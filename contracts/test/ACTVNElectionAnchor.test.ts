import { expect } from 'chai';
import { ethers } from 'hardhat';

describe('ACTVNElectionAnchor', () => {
  const ELECTION_ID = ethers.keccak256(ethers.toUtf8Bytes('opaque-uuid-v4-001'));
  const CONFIG_HASH = ethers.keccak256(ethers.toUtf8Bytes('config-snapshot-v1'));
  const PUBKEY_HASH = ethers.keccak256(ethers.toUtf8Bytes('election-pubkey-v1'));
  const MERKLE_OPEN = ethers.keccak256(ethers.toUtf8Bytes('merkle-checkpoint-1'));
  const MERKLE_FINAL = ethers.keccak256(ethers.toUtf8Bytes('merkle-final-root'));
  const AUDIT_HEAD = ethers.keccak256(ethers.toUtf8Bytes('audit-head-seq-100'));
  const RESULT_HASH = ethers.keccak256(ethers.toUtf8Bytes('tally-result-v1'));
  const IMAGE_HASH = ethers.keccak256(ethers.toUtf8Bytes('tally-worker-sha256'));

  async function deployFixture() {
    const [admin, committee, supervisor, anchorWriter, attacker] =
      await ethers.getSigners();
    const Factory = await ethers.getContractFactory('ACTVNElectionAnchor');
    const contract = await Factory.deploy(
      committee.address,
      supervisor.address,
      anchorWriter.address,
    );
    await contract.waitForDeployment();
    return { contract, admin, committee, supervisor, anchorWriter, attacker };
  }

  describe('1. Access Control & Role Separation', () => {
    it('từ chối triển khai nếu committee trùng địa chỉ supervisor', async () => {
      const [, committee, , anchorWriter] = await ethers.getSigners();
      const Factory = await ethers.getContractFactory('ACTVNElectionAnchor');
      await expect(
        Factory.deploy(committee.address, committee.address, anchorWriter.address),
      ).to.be.revertedWithCustomError(Factory, 'InvalidRoleSeparation');
    });

    it('chặn tài khoản trái phép (attacker) đăng ký, khóa hoặc neo kết quả', async () => {
      const { contract, committee, attacker } = await deployFixture();

      await expect(
        contract.connect(attacker).registerElection(ELECTION_ID),
      ).to.be.revertedWithCustomError(contract, 'UnauthorizedRole');

      await contract.connect(committee).registerElection(ELECTION_ID);

      await expect(
        contract
          .connect(attacker)
          .lockElection(ELECTION_ID, CONFIG_HASH, PUBKEY_HASH),
      ).to.be.revertedWithCustomError(contract, 'UnauthorizedRole');
    });

    it('chặn committee tự xác nhận chéo (chỉ supervisor mới được attestResult)', async () => {
      const { contract, committee } = await deployFixture();

      await contract.connect(committee).registerElection(ELECTION_ID);
      await contract
        .connect(committee)
        .lockElection(ELECTION_ID, CONFIG_HASH, PUBKEY_HASH);
      await contract.connect(committee).openElection(ELECTION_ID);
      await contract
        .connect(committee)
        .closeElection(ELECTION_ID, MERKLE_FINAL, 100);
      await contract
        .connect(committee)
        .commitResult(ELECTION_ID, MERKLE_FINAL, RESULT_HASH, IMAGE_HASH, 105, 100);

      await expect(
        contract.connect(committee).attestResult(ELECTION_ID, RESULT_HASH),
      ).to.be.revertedWithCustomError(contract, 'UnauthorizedRole');
    });
  });

  describe('2. Election State Machine', () => {
    it('chặn nhảy cóc trạng thái (không thể mở khi chưa khóa, không thể ghi kết quả khi chưa đóng)', async () => {
      const { contract, committee } = await deployFixture();
      await contract.connect(committee).registerElection(ELECTION_ID);

      await expect(
        contract.connect(committee).openElection(ELECTION_ID),
      ).to.be.revertedWithCustomError(contract, 'InvalidStateTransition');

      await contract
        .connect(committee)
        .lockElection(ELECTION_ID, CONFIG_HASH, PUBKEY_HASH);

      await expect(
        contract
          .connect(committee)
          .commitResult(ELECTION_ID, MERKLE_FINAL, RESULT_HASH, IMAGE_HASH, 10, 10),
      ).to.be.revertedWithCustomError(contract, 'InvalidStateTransition');
    });

    it('không cho phép ghi đè kết quả sau khi đã commitResult (bất biến)', async () => {
      const { contract, committee } = await deployFixture();
      await contract.connect(committee).registerElection(ELECTION_ID);
      await contract
        .connect(committee)
        .lockElection(ELECTION_ID, CONFIG_HASH, PUBKEY_HASH);
      await contract.connect(committee).openElection(ELECTION_ID);
      await contract
        .connect(committee)
        .closeElection(ELECTION_ID, MERKLE_FINAL, 100);

      await contract
        .connect(committee)
        .commitResult(ELECTION_ID, MERKLE_FINAL, RESULT_HASH, IMAGE_HASH, 105, 100);

      await expect(
        contract
          .connect(committee)
          .commitResult(ELECTION_ID, MERKLE_FINAL, RESULT_HASH, IMAGE_HASH, 105, 99),
      ).to.be.revertedWithCustomError(contract, 'InvalidStateTransition');
    });
  });

  describe('3. Data Integrity, Audit Commitment & Attestation', () => {
    it('chặn commitResult nếu vi phạm đối soát R1 (ballotsCast > credentialsIssued)', async () => {
      const { contract, committee } = await deployFixture();
      await contract.connect(committee).registerElection(ELECTION_ID);
      await contract
        .connect(committee)
        .lockElection(ELECTION_ID, CONFIG_HASH, PUBKEY_HASH);
      await contract.connect(committee).openElection(ELECTION_ID);
      await contract
        .connect(committee)
        .closeElection(ELECTION_ID, MERKLE_FINAL, 101);

      await expect(
        contract
          .connect(committee)
          .commitResult(ELECTION_ID, MERKLE_FINAL, RESULT_HASH, IMAGE_HASH, 100, 101),
      ).to.be.revertedWithCustomError(contract, 'ReconciliationViolationR1');
    });

    it('lưu đủ audit checkpoint, merkle checkpoint và xác nhận chéo thành công', async () => {
      const { contract, committee, supervisor, anchorWriter } =
        await deployFixture();

      await contract.connect(anchorWriter).registerElection(ELECTION_ID);
      await contract
        .connect(anchorWriter)
        .lockElection(ELECTION_ID, CONFIG_HASH, PUBKEY_HASH);
      await contract.connect(committee).openElection(ELECTION_ID);

      await expect(
        contract
          .connect(anchorWriter)
          .recordMerkleCheckpoint(ELECTION_ID, MERKLE_OPEN, 50),
      ).to.emit(contract, 'MerkleCheckpointAdded');

      await expect(
        contract
          .connect(anchorWriter)
          .recordAuditCheckpoint(ELECTION_ID, AUDIT_HEAD, 100),
      ).to.emit(contract, 'AuditCheckpointAnchored');

      await contract
        .connect(committee)
        .closeElection(ELECTION_ID, MERKLE_FINAL, 100);

      await contract
        .connect(committee)
        .commitResult(ELECTION_ID, MERKLE_FINAL, RESULT_HASH, IMAGE_HASH, 105, 100);

      // Supervisor đưa sai hash -> từ chối
      const wrongHash = ethers.keccak256(ethers.toUtf8Bytes('wrong-hash'));
      await expect(
        contract.connect(supervisor).attestResult(ELECTION_ID, wrongHash),
      ).to.be.revertedWithCustomError(contract, 'ResultHashMismatch');

      // Supervisor xác nhận đúng hash -> ATTESTED
      await expect(
        contract.connect(supervisor).attestResult(ELECTION_ID, RESULT_HASH),
      ).to.emit(contract, 'ResultAttested');

      const el = await contract.getElection(ELECTION_ID);
      expect(el.state).to.equal(6n); // ATTESTED
      expect(await contract.getAuditCheckpointCount(ELECTION_ID)).to.equal(1n);
      expect(await contract.getMerkleCheckpointCount(ELECTION_ID)).to.equal(2n);
    });
  });
});
