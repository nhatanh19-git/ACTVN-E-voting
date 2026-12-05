export interface CandidateItem {
  id: string;
  electionId: string;
  contestId: string;
  studentCode: string;
  fullName: string;
  unitName: string;
  bioSummary: string;
  displayOrder: number;
  hasConflictOfInterest?: boolean;
}

export interface CreateCandidateInput {
  electionId: string;
  contestId: string;
  studentCode: string;
  fullName: string;
  unitName: string;
  bioSummary: string;
}

export interface VoterEntry {
  id: string;
  electionId: string;
  studentCode: string;
  maskedName: string;
  unitSnapshot: string;
  isEligible: boolean;
  credentialIssued: boolean;
}

export interface UnitVoterSummary {
  unitName: string;
  eligibleCount: number;
  credentialsIssued: number;
}

export interface VoterImportRow {
  rowNumber: number;
  studentCode: string;
  fullName: string;
  unitName: string;
  status: 'VALID' | 'ERROR';
  errorMessage?: string;
}
