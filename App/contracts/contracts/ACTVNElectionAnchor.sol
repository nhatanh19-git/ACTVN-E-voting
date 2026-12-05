// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ACTVNElectionAnchor
 * @notice Hợp đồng neo bằng chứng toàn vẹn (commitment) cho ACTVN E-Voting trên mạng riêng.
 * @dev Thiết kế bảo mật:
 *  - Chỉ nhận kiểu dữ liệu cố định (bytes32, uint32, uint64), KHÔNG nhận string tự do để tránh ghi nhầm PII.
 *  - KHÔNG lưu phiếu rõ, KHÔNG lưu mã sinh viên, email hay hash của dữ liệu có không gian nhỏ.
 *  - Không thay thế bí mật phiếu hay kiểm tra tư cách cử tri; chỉ đóng vai trò sổ cái đối chứng bất biến.
 */
contract ACTVNElectionAnchor {
    enum ElectionState {
        NONE,
        REGISTERED,
        LOCKED,
        OPEN,
        CLOSED,
        RESULT_COMMITTED,
        ATTESTED
    }

    struct ElectionRecord {
        bytes32 electionId; // UUID ngẫu nhiên (opaque), KHÔNG dùng tên gợi danh tính
        bytes32 configHash;
        bytes32 publicKeyHash;
        ElectionState state;
        uint64 registeredAt;
        uint64 closedAt;
    }

    struct ResultCommitment {
        bytes32 merkleRoot;
        bytes32 resultHash;
        bytes32 tallyWorkerImageHash;
        uint32 totalCredentialsIssued;
        uint32 totalBallotsCast;
        uint64 committedAt;
        bool supervisorAttested;
        uint64 attestedAt;
    }

    struct AuditCheckpoint {
        bytes32 auditHeadHash;
        uint64 seq;
        uint64 timestamp;
    }

    // ==================== ACCESS CONTROL ====================
    address public immutable admin;
    address public committee;
    address public supervisor;
    address public anchorWriter;

    // ==================== STORAGE ====================
    uint16 public constant SCHEMA_VERSION = 1;

    mapping(bytes32 => ElectionRecord) private elections;
    mapping(bytes32 => ResultCommitment) private results;
    mapping(bytes32 => AuditCheckpoint[]) private auditCheckpoints;
    mapping(bytes32 => bytes32[]) private merkleCheckpoints;

    // ==================== EVENTS ====================
    event RolesUpdated(
        address indexed committee,
        address indexed supervisor,
        address indexed anchorWriter
    );
    event ElectionRegistered(
        bytes32 indexed electionId,
        uint64 timestamp,
        uint16 schemaVersion
    );
    event ElectionLocked(
        bytes32 indexed electionId,
        bytes32 configHash,
        bytes32 publicKeyHash,
        uint64 timestamp
    );
    event ElectionStateChanged(
        bytes32 indexed electionId,
        ElectionState newState,
        uint64 timestamp
    );
    event MerkleCheckpointAdded(
        bytes32 indexed electionId,
        bytes32 merkleRoot,
        uint32 ballotCount,
        uint64 timestamp
    );
    event AuditCheckpointAnchored(
        bytes32 indexed electionId,
        bytes32 auditHeadHash,
        uint64 seq,
        uint64 timestamp
    );
    event ResultCommitted(
        bytes32 indexed electionId,
        bytes32 merkleRoot,
        bytes32 resultHash,
        bytes32 tallyWorkerImageHash,
        uint32 totalCredentialsIssued,
        uint32 totalBallotsCast,
        uint64 timestamp
    );
    event ResultAttested(
        bytes32 indexed electionId,
        bytes32 resultHash,
        address indexed supervisor,
        uint64 timestamp
    );

    // ==================== ERRORS ====================
    error UnauthorizedRole();
    error InvalidRoleSeparation();
    error InvalidElectionId();
    error ElectionAlreadyExists();
    error InvalidStateTransition(ElectionState current, ElectionState expected);
    error ReconciliationViolationR1();
    error ResultHashMismatch();
    error ZeroHashNotAllowed();

    // ==================== MODIFIERS ====================
    modifier onlyAdmin() {
        if (msg.sender != admin) revert UnauthorizedRole();
        _;
    }

    modifier onlyCommitteeOrWriter() {
        if (msg.sender != committee && msg.sender != anchorWriter) {
            revert UnauthorizedRole();
        }
        _;
    }

    modifier onlySupervisor() {
        if (msg.sender != supervisor) revert UnauthorizedRole();
        _;
    }

    constructor(
        address _committee,
        address _supervisor,
        address _anchorWriter
    ) {
        if (
            _committee == address(0) ||
            _supervisor == address(0) ||
            _anchorWriter == address(0)
        ) {
            revert UnauthorizedRole();
        }
        if (_committee == _supervisor) {
            revert InvalidRoleSeparation();
        }
        admin = msg.sender;
        committee = _committee;
        supervisor = _supervisor;
        anchorWriter = _anchorWriter;
        emit RolesUpdated(_committee, _supervisor, _anchorWriter);
    }

    // ==================== 1. ELECTION REGISTRY ====================
    function registerElection(bytes32 electionId) external onlyCommitteeOrWriter {
        if (electionId == bytes32(0)) revert InvalidElectionId();
        if (elections[electionId].state != ElectionState.NONE) {
            revert ElectionAlreadyExists();
        }

        uint64 ts = uint64(block.timestamp);
        elections[electionId] = ElectionRecord({
            electionId: electionId,
            configHash: bytes32(0),
            publicKeyHash: bytes32(0),
            state: ElectionState.REGISTERED,
            registeredAt: ts,
            closedAt: 0
        });

        emit ElectionRegistered(electionId, ts, SCHEMA_VERSION);
    }

    // ==================== 2. ELECTION STATE ====================
    function lockElection(
        bytes32 electionId,
        bytes32 configHash,
        bytes32 publicKeyHash
    ) external onlyCommitteeOrWriter {
        ElectionRecord storage el = elections[electionId];
        if (el.state != ElectionState.REGISTERED) {
            revert InvalidStateTransition(el.state, ElectionState.REGISTERED);
        }
        if (configHash == bytes32(0) || publicKeyHash == bytes32(0)) {
            revert ZeroHashNotAllowed();
        }

        el.configHash = configHash;
        el.publicKeyHash = publicKeyHash;
        el.state = ElectionState.LOCKED;

        emit ElectionLocked(
            electionId,
            configHash,
            publicKeyHash,
            uint64(block.timestamp)
        );
    }

    function openElection(bytes32 electionId) external onlyCommitteeOrWriter {
        ElectionRecord storage el = elections[electionId];
        if (el.state != ElectionState.LOCKED) {
            revert InvalidStateTransition(el.state, ElectionState.LOCKED);
        }

        el.state = ElectionState.OPEN;
        emit ElectionStateChanged(
            electionId,
            ElectionState.OPEN,
            uint64(block.timestamp)
        );
    }

    function closeElection(
        bytes32 electionId,
        bytes32 finalMerkleRoot,
        uint32 totalBallotsCast
    ) external onlyCommitteeOrWriter {
        ElectionRecord storage el = elections[electionId];
        if (el.state != ElectionState.OPEN) {
            revert InvalidStateTransition(el.state, ElectionState.OPEN);
        }
        if (finalMerkleRoot == bytes32(0)) revert ZeroHashNotAllowed();

        uint64 ts = uint64(block.timestamp);
        el.state = ElectionState.CLOSED;
        el.closedAt = ts;

        merkleCheckpoints[electionId].push(finalMerkleRoot);
        emit MerkleCheckpointAdded(
            electionId,
            finalMerkleRoot,
            totalBallotsCast,
            ts
        );
        emit ElectionStateChanged(electionId, ElectionState.CLOSED, ts);
    }

    // ==================== 3. AUDIT COMMITMENT ====================
    function recordMerkleCheckpoint(
        bytes32 electionId,
        bytes32 merkleRoot,
        uint32 ballotCount
    ) external onlyCommitteeOrWriter {
        ElectionRecord storage el = elections[electionId];
        if (el.state != ElectionState.OPEN) {
            revert InvalidStateTransition(el.state, ElectionState.OPEN);
        }
        if (merkleRoot == bytes32(0)) revert ZeroHashNotAllowed();

        merkleCheckpoints[electionId].push(merkleRoot);
        emit MerkleCheckpointAdded(
            electionId,
            merkleRoot,
            ballotCount,
            uint64(block.timestamp)
        );
    }

    function recordAuditCheckpoint(
        bytes32 electionId,
        bytes32 auditHeadHash,
        uint64 seq
    ) external onlyCommitteeOrWriter {
        if (elections[electionId].state == ElectionState.NONE) {
            revert InvalidStateTransition(
                ElectionState.NONE,
                ElectionState.REGISTERED
            );
        }
        if (auditHeadHash == bytes32(0)) revert ZeroHashNotAllowed();

        uint64 ts = uint64(block.timestamp);
        auditCheckpoints[electionId].push(
            AuditCheckpoint({
                auditHeadHash: auditHeadHash,
                seq: seq,
                timestamp: ts
            })
        );

        emit AuditCheckpointAnchored(electionId, auditHeadHash, seq, ts);
    }

    // ==================== 4. RESULT COMMITMENT & ATTESTATION ====================
    function commitResult(
        bytes32 electionId,
        bytes32 merkleRoot,
        bytes32 resultHash,
        bytes32 tallyWorkerImageHash,
        uint32 totalCredentialsIssued,
        uint32 totalBallotsCast
    ) external onlyCommitteeOrWriter {
        ElectionRecord storage el = elections[electionId];
        if (el.state != ElectionState.CLOSED) {
            revert InvalidStateTransition(el.state, ElectionState.CLOSED);
        }
        if (
            merkleRoot == bytes32(0) ||
            resultHash == bytes32(0) ||
            tallyWorkerImageHash == bytes32(0)
        ) {
            revert ZeroHashNotAllowed();
        }
        // Quy tắc đối soát R1 trên chuỗi
        if (totalBallotsCast > totalCredentialsIssued) {
            revert ReconciliationViolationR1();
        }

        uint64 ts = uint64(block.timestamp);
        results[electionId] = ResultCommitment({
            merkleRoot: merkleRoot,
            resultHash: resultHash,
            tallyWorkerImageHash: tallyWorkerImageHash,
            totalCredentialsIssued: totalCredentialsIssued,
            totalBallotsCast: totalBallotsCast,
            committedAt: ts,
            supervisorAttested: false,
            attestedAt: 0
        });
        el.state = ElectionState.RESULT_COMMITTED;

        emit ResultCommitted(
            electionId,
            merkleRoot,
            resultHash,
            tallyWorkerImageHash,
            totalCredentialsIssued,
            totalBallotsCast,
            ts
        );
    }

    /**
     * @notice Xác nhận chéo từ nút của Election Supervisor sau khi tự kiểm tra ngoài chuỗi.
     */
    function attestResult(
        bytes32 electionId,
        bytes32 expectedResultHash
    ) external onlySupervisor {
        ElectionRecord storage el = elections[electionId];
        if (el.state != ElectionState.RESULT_COMMITTED) {
            revert InvalidStateTransition(
                el.state,
                ElectionState.RESULT_COMMITTED
            );
        }

        ResultCommitment storage res = results[electionId];
        if (res.resultHash != expectedResultHash) {
            revert ResultHashMismatch();
        }

        uint64 ts = uint64(block.timestamp);
        res.supervisorAttested = true;
        res.attestedAt = ts;
        el.state = ElectionState.ATTESTED;

        emit ResultAttested(electionId, expectedResultHash, msg.sender, ts);
    }

    // ==================== VIEW FUNCTIONS ====================
    function getElection(
        bytes32 electionId
    ) external view returns (ElectionRecord memory) {
        return elections[electionId];
    }

    function getResultCommitment(
        bytes32 electionId
    ) external view returns (ResultCommitment memory) {
        return results[electionId];
    }

    function getAuditCheckpointCount(
        bytes32 electionId
    ) external view returns (uint256) {
        return auditCheckpoints[electionId].length;
    }

    function getAuditCheckpointAt(
        bytes32 electionId,
        uint256 index
    ) external view returns (AuditCheckpoint memory) {
        return auditCheckpoints[electionId][index];
    }

    function getMerkleCheckpointCount(
        bytes32 electionId
    ) external view returns (uint256) {
        return merkleCheckpoints[electionId].length;
    }
}
