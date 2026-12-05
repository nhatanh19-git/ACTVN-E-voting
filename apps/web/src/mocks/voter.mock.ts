import type {
  BallotDefinition,
  VoteReceipt,
  VoterElectionItem,
} from '../types/voter';

export const MOCK_VOTER_ELECTIONS: VoterElectionItem[] = [
  {
    id: 'el-01',
    code: 'BCH-DOAN-2026',
    title: 'Bầu cử Ban Chấp hành Đoàn Học viện Khóa XI',
    state: 'OPEN',
    openAt: '08:00 · 01/12/2026',
    closeAt: '20:00 · 05/12/2026',
    isEligible: true,
    credentialIssued: false,
  },
  {
    id: 'el-02',
    code: 'BCH-HOI-SV-2026',
    title: 'Bầu cử Ban Chấp hành Hội Sinh viên Học viện',
    state: 'LOCKED',
    openAt: '08:00 · 10/12/2026',
    closeAt: '17:00 · 12/12/2026',
    isEligible: true,
    credentialIssued: false,
  },
  {
    id: 'el-03',
    code: 'LOP-AT18A-2026',
    title: 'Bầu Ban Cán sự Lớp AT18A — Năm học 2026–2027',
    state: 'PUBLISHED',
    openAt: '08:00 · 27/11/2026',
    closeAt: '17:00 · 28/11/2026',
    isEligible: true,
    credentialIssued: true,
  },
];

export const MOCK_BALLOT_DEFINITIONS: Record<string, BallotDefinition> = {
  'el-01': {
    electionId: 'el-01',
    electionCode: 'BCH-DOAN-2026',
    electionTitle: 'Bầu cử Ban Chấp hành Đoàn Học viện Khóa XI',
    contests: [
      {
        id: 'ct-01',
        title: 'Ủy viên Ban Chấp hành Đoàn Học viện',
        seats: 2,
        minSelections: 0,
        maxSelections: 2,
        candidates: [
          {
            id: 'cand-01',
            fullName: 'Nguyễn Hoàng Nam',
            unitName: 'Chi đoàn AT18A',
            bioSummary: 'Bí thư Chi đoàn AT18A, Sinh viên 5 tốt cấp Học viện.',
          },
          {
            id: 'cand-02',
            fullName: 'Trần Thu Hà',
            unitName: 'Chi đoàn CT18B',
            bioSummary: 'Ủy viên BCH Liên chi đoàn Khoa CNTT.',
          },
          {
            id: 'cand-03',
            fullName: 'Phạm Đức Anh',
            unitName: 'Chi đoàn DT18C',
            bioSummary: 'Chủ nhiệm CLB An toàn thông tin.',
          },
          {
            id: 'cand-04',
            fullName: 'Lê Thị Mai',
            unitName: 'Chi đoàn AT19A',
            bioSummary: 'Phó Bí thư Chi đoàn AT19A.',
          },
        ],
      },
    ],
  },
};

export const MOCK_INITIAL_RECEIPTS: VoteReceipt[] = [
  {
    electionId: 'el-03',
    electionCode: 'LOP-AT18A-2026',
    electionTitle: 'Bầu Ban Cán sự Lớp AT18A — Năm học 2026–2027',
    receiptHash:
      '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
    receivedBucket: '10:15 – 10:30 · 27/11/2026',
    systemSignature: 'sig_ed25519_demo_991a04f2',
  },
];
