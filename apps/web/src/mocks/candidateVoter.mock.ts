import type {
  CandidateItem,
  UnitVoterSummary,
  VoterEntry,
  VoterImportRow,
} from '../types/candidateVoter';

export const MOCK_CANDIDATES: CandidateItem[] = [
  {
    id: 'cand-01',
    electionId: 'el-01',
    contestId: 'ct-01',
    studentCode: 'AT180201',
    fullName: 'Nguyễn Hoàng Nam',
    unitName: 'Chi đoàn AT18A',
    bioSummary: 'Bí thư Chi đoàn AT18A, Sinh viên 5 tốt cấp Học viện.',
    displayOrder: 1,
  },
  {
    id: 'cand-02',
    electionId: 'el-01',
    contestId: 'ct-01',
    studentCode: 'CT180112',
    fullName: 'Trần Thu Hà',
    unitName: 'Chi đoàn CT18B',
    bioSummary: 'Ủy viên BCH Liên chi đoàn Khoa CNTT.',
    displayOrder: 2,
  },
  {
    id: 'cand-03',
    electionId: 'el-02',
    contestId: 'ct-02',
    studentCode: 'DT180045',
    fullName: 'Phạm Đức Anh',
    unitName: 'Chi hội DT18C',
    bioSummary: 'Chủ nhiệm CLB An toàn thông tin.',
    displayOrder: 1,
  },
  {
    id: 'cand-04',
    electionId: 'el-02',
    contestId: 'ct-03',
    studentCode: 'AT190088',
    fullName: 'Lê Thị Mai',
    unitName: 'Chi hội AT19A',
    bioSummary: 'Phó Bí thư Chi đoàn AT19A.',
    displayOrder: 1,
  },
];

export const MOCK_VOTERS: VoterEntry[] = [
  {
    id: 'v-01',
    electionId: 'el-01',
    studentCode: 'AT180101',
    maskedName: 'Lê M*** T***',
    unitSnapshot: 'Lớp AT18A · Khoa ATTT',
    isEligible: true,
    credentialIssued: true,
  },
  {
    id: 'v-02',
    electionId: 'el-01',
    studentCode: 'AT180102',
    maskedName: 'Phạm V*** H***',
    unitSnapshot: 'Lớp AT18A · Khoa ATTT',
    isEligible: true,
    credentialIssued: false,
  },
  {
    id: 'v-03',
    electionId: 'el-01',
    studentCode: 'CT180015',
    maskedName: 'Nguyễn T*** L***',
    unitSnapshot: 'Lớp CT18B · Khoa CNTT',
    isEligible: true,
    credentialIssued: true,
  },
  {
    id: 'v-04',
    electionId: 'el-02',
    studentCode: 'AT190020',
    maskedName: 'Hoàng Đ*** M***',
    unitSnapshot: 'Lớp AT19A · Khoa ATTT',
    isEligible: true,
    credentialIssued: false,
  },
];

export const MOCK_UNIT_SUMMARIES: Record<string, UnitVoterSummary[]> = {
  'el-01': [
    { unitName: 'Khoa An toàn Thông tin', eligibleCount: 1850, credentialsIssued: 1240 },
    { unitName: 'Khoa Công nghệ Thông tin', eligibleCount: 1450, credentialsIssued: 918 },
    { unitName: 'Khoa Điện tử Viễn thông', eligibleCount: 900, credentialsIssued: 530 },
  ],
  'el-02': [
    { unitName: 'Khoa An toàn Thông tin', eligibleCount: 1850, credentialsIssued: 0 },
  ],
};

export const MOCK_IMPORT_PREVIEW: VoterImportRow[] = [
  {
    rowNumber: 1,
    studentCode: 'AT190105',
    fullName: 'Đỗ Quang Huy',
    unitName: 'Lớp AT19A · Khoa ATTT',
    status: 'VALID',
  },
  {
    rowNumber: 2,
    studentCode: 'AT180101',
    fullName: 'Lê Minh Tuấn',
    unitName: 'Lớp AT18A · Khoa ATTT',
    status: 'ERROR',
    errorMessage: 'Trùng mã sinh viên trong danh sách hiện tại',
  },
  {
    rowNumber: 3,
    studentCode: 'DT190044',
    fullName: 'Vũ Ngọc Ánh',
    unitName: 'Lớp DT19B · Khoa ĐTVT',
    status: 'VALID',
  },
];
