import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import type { ElectionState } from '../elections/elections.repository.js';
import type {
  CandidateResultRecord,
  ElectionResultRecord,
  ResultsRepository,
} from './results.repository.js';
import { ResultsService } from './results.service.js';

class InMemoryResultsRepository implements ResultsRepository {
  electionStates: Record<string, ElectionState> = { 'el-1': 'CLOSED' };
  results: ElectionResultRecord[] = [];

  async getElectionState(electionId: string): Promise<ElectionState | null> {
    return this.electionStates[electionId] ?? null;
  }

  async savePreliminaryResult(data: {
    electionId: string;
    tallyRunId: string;
    totalCredentialsIssued: number;
    totalBallotsCast: number;
    merkleRoot: string;
    resultHash: string;
    tallyWorkerImageHash: string;
    candidateResults: Omit<CandidateResultRecord, 'id'>[];
  }): Promise<ElectionResultRecord> {
    const rec: ElectionResultRecord = {
      id: `res-${this.results.length + 1}`,
      ...data,
      status: 'PRELIMINARY',
      computedAt: new Date(),
      publishedAt: null,
      candidateResults: data.candidateResults.map((c, idx) => ({
        ...c,
        id: `cr-${idx + 1}`,
      })),
    };
    this.results.push(rec);
    return rec;
  }

  async findPreliminaryByElection(
    electionId: string,
  ): Promise<ElectionResultRecord | null> {
    return (
      this.results.find(
        (r) => r.electionId === electionId && r.status === 'PRELIMINARY',
      ) ?? null
    );
  }

  async findPublishedByElection(
    electionId: string,
  ): Promise<ElectionResultRecord | null> {
    return (
      this.results.find(
        (r) => r.electionId === electionId && r.status === 'PUBLISHED',
      ) ?? null
    );
  }

  async findById(resultId: string): Promise<ElectionResultRecord | null> {
    return this.results.find((r) => r.id === resultId) ?? null;
  }

  async publishResultTx(
    electionId: string,
    resultId: string,
  ): Promise<ElectionResultRecord> {
    const rec = this.results.find((r) => r.id === resultId)!;
    rec.status = 'PUBLISHED';
    rec.publishedAt = new Date();
    this.electionStates[electionId] = 'PUBLISHED';
    return rec;
  }
}

const HASH_64 = 'a'.repeat(64);

describe('ResultsService', () => {
  let repo: InMemoryResultsRepository;
  let service: ResultsService;

  beforeEach(() => {
    repo = new InMemoryResultsRepository();
    service = new ResultsService(repo);
  });

  it('chặn ghi kết quả nếu vi phạm đối soát R1 (số phiếu > số credential đã cấp)', async () => {
    await expect(
      service.recordPreliminary('el-1', {
        tallyRunId: '00000000-0000-0000-0000-000000000001',
        totalCredentialsIssued: 100,
        totalBallotsCast: 101,
        merkleRoot: HASH_64,
        resultHash: HASH_64,
        tallyWorkerImageHash: HASH_64,
        candidateResults: [
          {
            contestId: 'ct-1',
            candidateId: 'cand-1',
            selectionKind: 'CANDIDATE',
            voteCount: 101,
            outcome: 'ELECTED',
          },
        ],
      }),
    ).rejects.toThrow(ConflictError);
  });

  it('ghi kết quả sơ bộ, chỉ cho phép xem sơ bộ trước công bố và công bố chính thức', async () => {
    const prelim = await service.recordPreliminary('el-1', {
      tallyRunId: '00000000-0000-0000-0000-000000000001',
      totalCredentialsIssued: 100,
      totalBallotsCast: 98,
      merkleRoot: HASH_64,
      resultHash: HASH_64,
      tallyWorkerImageHash: HASH_64,
      candidateResults: [
        {
          contestId: 'ct-1',
          candidateId: 'cand-1',
          selectionKind: 'CANDIDATE',
          voteCount: 60,
          outcome: 'ELECTED',
        },
        {
          contestId: 'ct-1',
          candidateId: null,
          selectionKind: 'UNDERVOTE',
          voteCount: 38,
          outcome: 'STATISTIC',
        },
      ],
    });

    await expect(service.getPublished('el-1')).rejects.toThrow(NotFoundError);

    const published = await service.publishResult('el-1', prelim.id);
    expect(published.status).toBe('PUBLISHED');
    expect(repo.electionStates['el-1']).toBe('PUBLISHED');

    const fetched = await service.getPublished('el-1');
    expect(fetched.id).toBe(prelim.id);
  });
});
