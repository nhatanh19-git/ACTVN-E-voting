export type UserRoleCode = 'VOTER' | 'COMMITTEE' | 'SUPERVISOR' | 'SYSTEM_ADMIN';

export type ElectionState =
  | 'DRAFT'
  | 'LOCKED'
  | 'OPEN'
  | 'CLOSED'
  | 'TALLYING'
  | 'PENDING_PUBLISH'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'CANCELLED';

export interface DemoUser {
  id: string;
  fullName: string;
  role: UserRoleCode;
  unitName: string;
}

export interface ElectionSummary {
  id: string;
  code: string;
  title: string;
  state: ElectionState;
  closeAt: string;
  turnoutPercent?: number;
  eligibleCount?: number;
  credentialsIssued?: number;
  hasVoted?: boolean;
}
