import type { ElectionState } from './ui';

export type DisclosureLevel = 'M0' | 'M1' | 'M2' | 'M3';

export interface ContestItem {
  id: string;
  electionId: string;
  title: string;
  seats: number;
  minSelections: number;
  maxSelections: number;
  displayOrder: number;
}

export interface ElectionDetail {
  id: string;
  code: string;
  title: string;
  electionType: string;
  state: ElectionState;
  openAt: string;
  closeAt: string;
  disclosureLevel: DisclosureLevel;
  minGroupSizeK: number;
  configHash: string | null;
  version: number;
  eligibleCount: number;
  credentialsIssued: number;
  contests: ContestItem[];
}

export interface CreateElectionInput {
  code: string;
  title: string;
  electionType: string;
  openAt: string;
  closeAt: string;
  disclosureLevel: DisclosureLevel;
  minGroupSizeK: number;
}

export interface UpdateElectionConfigInput {
  id: string;
  title: string;
  openAt: string;
  closeAt: string;
  disclosureLevel: DisclosureLevel;
  minGroupSizeK: number;
  version: number;
}
