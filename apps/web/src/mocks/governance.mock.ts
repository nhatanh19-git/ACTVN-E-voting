import type {
  ApprovalRequestItem,
  AuditLogEntry,
  ElectionResultsData,
  TallyReconciliation,
} from '../types/governance';

export const MOCK_APPROVALS: ApprovalRequestItem[] = [
  {
    id: 'apr-01',
    electionId: 'el-01',
    electionCode: 'BCH-HOI-SV-2026',
    electionTitle: 'Bầu cử Ban Chấp hành Hội Sinh viên Học viện',
    approvalType: 'LOCK_CONFIG',
    status: 'PENDING',
    requestedByName: 'Nguyễn Văn An (BTC)',
    requestedAt: '21:10 · 01/12/2026',
    payloadHash:
      '7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069',
  },
  {
    id: 'apr-02',
    electionId: 'el-02',
    electionCode: 'BCH-DOAN-2026',
    electionTitle: 'Bầu cử Ban Chấp hành Đoàn Học viện Khóa XI',
    approvalType: 'TALLY_START',
    status: 'PENDING',
    requestedByName: 'Nguyễn Văn An (BTC)',
    requestedAt: '21:35 · 01/12/2026',
    payloadHash:
      '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae',
  },
];

export const MOCK_RECONCILIATION: TallyReconciliation = {
  credentialsIssued: 2688,
  ballotsCast: 2671,
  merkleRoot: '0'.repeat(64),
  state: 'CLOSED',
  pendingApproval: null,
};

export const MOCK_RESULTS: ElectionResultsData = {
  electionId: 'el-03',
  electionCode: 'LOP-AT18A-2026',
  electionTitle: 'Bầu Ban Cán sự Lớp AT18A — Năm học 2026–2027',
  turnoutText: '48 / 52 cử tri (92.3%)',
  resultHash:
    '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  contests: [
    {
      contestId: 'ct-04',
      contestTitle: 'Lớp trưởng Lớp AT18A',
      validBallots: 47,
      undervotes: 1,
      overvotes: 0,
      candidates: [
        {
          id: 'r-01',
          fullName: 'Nguyễn Văn Minh',
          unitName: 'Lớp AT18A',
          voteCount: 33,
          percentage: 68.8,
          outcome: 'ELECTED',
        },
        {
          id: 'r-02',
          fullName: 'Trần Quốc Bảo',
          unitName: 'Lớp AT18A',
          voteCount: 14,
          percentage: 29.2,
          outcome: 'NOT_ELECTED',
        },
      ],
    },
  ],
};

export const MOCK_AUDIT_LOGS: AuditLogEntry[] = [
  {
    seq: 104,
    electionCode: 'BCH-DOAN-2026',
    eventType: 'BALLOT_BATCH_ACCEPTED',
    actorLabel: 'Cast Gateway (Hệ thống)',
    targetLabel: 'Lô 42 phiếu hợp lệ',
    prevHash: '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8',
    recordHash:
      '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92',
    createdAt: '21:30 · 01/12/2026',
  },
  {
    seq: 103,
    electionCode: 'BCH-DOAN-2026',
    eventType: 'CREDENTIAL_ISSUED_BUCKET',
    actorLabel: 'Credential Service',
    targetLabel: 'Khoảng 21:15–21:30 (38 lượt)',
    prevHash: '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
    recordHash:
      '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8',
    createdAt: '21:30 · 01/12/2026',
  },
  {
    seq: 102,
    electionCode: 'BCH-DOAN-2026',
    eventType: 'ELECTION_OPENED',
    actorLabel: 'Nguyễn Văn An (BTC)',
    targetLabel: 'BCH-DOAN-2026',
    prevHash: 'd4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35',
    recordHash:
      '6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b',
    createdAt: '08:00 · 01/12/2026',
  },
];
