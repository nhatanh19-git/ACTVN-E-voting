import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

const base = process.env.ACTVN_TEST_URL ?? 'http://127.0.0.1:4000';
const DEMO_PASSWORD = 'Demo@12345';

async function call(path, { session, data, method = data ? 'POST' : 'GET', status } = {}) {
  const headers = new Headers();
  if (data) headers.set('Content-Type', 'application/json');
  if (session) {
    headers.set('Cookie', session.cookies);
    headers.set('X-CSRF-Token', session.csrfToken);
  }
  const response = await fetch(base + path, { headers, method, body: data ? JSON.stringify(data) : undefined });
  const body = await response.json();
  assert.ok(status ? response.status === status : response.ok,
    `${method} ${path} → ${response.status}: ${body.detail ?? ''}`);
  return { body: body.data ?? body, response };
}

async function login(username, password = DEMO_PASSWORD) {
  const { body, response } = await call('/api/v1/auth/login', { data: { username, password } });
  return {
    userId: body.user.id,
    csrfToken: body.csrfToken,
    cookies: response.headers.getSetCookie().map((entry) => entry.split(';')[0]).join('; '),
  };
}

const committee = await login('btc_an');
const supervisor = await login('gs_binh');
const admin = await login('admin');
const voter = await login('AT180101');
const suffix = randomUUID().slice(0, 8);
const { body: election } = await call('/api/v1/elections', {
  session: committee,
  data: {
    code: `SMOKE-${suffix}`, title: 'Bầu cử kiểm thử tiếng Việt',
    electionType: 'LOP_TRUONG', openAt: new Date(Date.now() - 60_000),
    closeAt: new Date(Date.now() + 3_600_000), disclosureLevel: 'M0',
  },
});
const path = `/api/v1/elections/${election.id}`;
await call('/api/v1/access/roles', { session: admin, data: {
  electionId: election.id, userId: supervisor.userId, roleCode: 'SUPERVISOR', basisReference: 'SMOKE',
} });
const { body: contest } = await call(path + '/contests', { session: committee, data: { title: 'Lớp trưởng' } });
const { body: second } = await call(path + '/contests', { session: committee, data: { title: 'Lớp phó' } });

async function addCandidate(contestId, fullName) {
  const { body } = await call(path + '/candidates', { session: committee, data: { contestId, fullName } });
  return body.id;
}

const firstCandidate = await addCandidate(contest.id, 'Nguyễn Thị Ánh');
await addCandidate(contest.id, 'Trần Đức Bình');
await addCandidate(second.id, 'Đỗ Bảo Châu');
const { body: imported } = await call(path + '/voters/imports', { session: committee, data: {
  entries: [
    { studentCode: 'AT180101', unitSnapshot: 'Lớp AT18A' },
    { studentCode: 'AT180101', unitSnapshot: 'Lớp AT18A' },
    { studentCode: 'KHONG-TON-TAI', unitSnapshot: 'Lớp thử nghiệm' },
  ],
} });
assert.equal(imported.insertedCount, 1);
assert.equal(imported.skippedCount, 2);

async function approve(approvalType) {
  const { body: approval } = await call(path + '/approvals', { session: committee, data: { approvalType } });
  const { body: list } = await call(path + '/approvals', { session: supervisor });
  assert.ok(list.some((item) => item.id === approval.id && item.status === 'PENDING'));
  await call(`${path}/approvals/${approval.id}/decision`, {
    session: supervisor, data: { decision: 'APPROVED', reason: 'Đã đối chiếu dữ liệu kiểm thử.' },
  });
}

await approve('LOCK_CONFIG');
await call(path + '/open', { session: committee, method: 'POST' });
const { body: candidates } = await call(path + '/candidates', { session: voter });
assert.ok(candidates.some((entry) => entry.fullName === 'Nguyễn Thị Ánh'));
const token = randomBytes(24).toString('hex');
const requestCredential = () => call(path + '/credentials', { session: voter, data: { blindedMessage: token } });
const { body: credential } = await requestCredential();
const { body: retry } = await requestCredential();
assert.equal(retry.blindSignature, credential.blindSignature);

function ballot(candidateId = firstCandidate) {
  return {
    electionId: election.id, token, signature: credential.blindSignature,
    ciphertextBase64: Buffer.from(JSON.stringify({
      electionId: election.id, nonce: randomUUID(),
      selectionsByContest: { [contest.id]: [candidateId], [second.id]: [] },
    })).toString('base64'),
  };
}

const selection = ballot();
await call('/cast/v1/ballots', { data: { ...selection, signature: 'a'.repeat(64) }, status: 401 });
await call('/cast/v1/ballots', { data: ballot(randomUUID()), status: 400 });
const { body: receipt } = await call('/cast/v1/ballots', { data: selection });
await call('/cast/v1/ballots', { data: ballot(), status: 409 });
await call(path + '/close', { session: committee, method: 'POST' });
const { body: resend } = await call('/cast/v1/ballots', { data: selection });
assert.equal(resend.ciphertextHash, receipt.ciphertextHash);
const { body: verified } = await call(`/cast/v1/receipts/${receipt.ciphertextHash}`);
assert.equal(verified.electionId, election.id);
const { body: reconciliation } = await call(path + '/reconciliation', { session: committee });
assert.equal(reconciliation.ballotsCast, 1);
assert.equal(reconciliation.credentialsIssued, 1);

await approve('TALLY_START');
await call(path + '/results', { session: voter, status: 404 });
const { body: preliminary } = await call(path + '/results/preliminary', { session: committee });
assert.equal(preliminary.totalBallotsCast, 1);
assert.ok(preliminary.candidateResults.some((row) =>
  row.candidate?.fullName === 'Nguyễn Thị Ánh' && row.voteCount === 1 && row.outcome === 'ELECTED'));
assert.ok(preliminary.candidateResults.some((row) =>
  row.contestId === second.id && row.selectionKind === 'UNDERVOTE' && row.voteCount === 1));

await approve('PUBLISH');
const { body: published } = await call(path + '/results', { session: voter });
assert.equal(published.resultHash, preliminary.resultHash);
const { body: audit } = await call(path + '/audit-events/verify', { session: supervisor, method: 'POST' });
assert.ok(audit.valid && audit.checkedCount >= 6);
console.log(`OK ${election.code}: 1 chứng thực, 1 phiếu, 1 người trúng cử, 1 hạng mục trắng, kết quả đã công bố.`);

