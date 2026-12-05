-- 002_immutability_and_constraints.sql
-- Chạy SAU khi Prisma đã tạo các bảng (prisma db push hoặc prisma migrate).
-- Bổ sung các ràng buộc PostgreSQL mà Prisma schema chưa biểu diễn trực tiếp.

-- 1. Hàm trigger chặn UPDATE và DELETE (bất biến dữ liệu)
CREATE OR REPLACE FUNCTION prevent_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Bang %.% la chi ghi them (append-only), cam thao tac %',
    TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

-- Áp dụng trigger bất biến cho hòm phiếu và nhật ký kiểm toán
DROP TRIGGER IF EXISTS trg_ballots_immutable ON ballotbox.ballots;
CREATE TRIGGER trg_ballots_immutable
  BEFORE UPDATE OR DELETE ON ballotbox.ballots
  FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

DROP TRIGGER IF EXISTS trg_spent_tokens_immutable ON ballotbox.spent_tokens;
CREATE TRIGGER trg_spent_tokens_immutable
  BEFORE UPDATE OR DELETE ON ballotbox.spent_tokens
  FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

DROP TRIGGER IF EXISTS trg_ballot_selections_immutable ON ballotbox.ballot_selections;
CREATE TRIGGER trg_ballot_selections_immutable
  BEFORE UPDATE OR DELETE ON ballotbox.ballot_selections
  FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit.audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_mutation();

-- 2. Ràng buộc CHECK cho phân tách nhiệm vụ (SoD-04): người đề nghị != người phê duyệt
ALTER TABLE core.approvals
  DROP CONSTRAINT IF EXISTS chk_approvals_sod_different_actors;
ALTER TABLE core.approvals
  ADD CONSTRAINT chk_approvals_sod_different_actors
  CHECK (decided_by IS NULL OR decided_by <> requested_by);

-- 3. Ràng buộc CHECK thời gian và số lượng trên cuộc bầu cử / cuộc bầu
ALTER TABLE core.elections
  DROP CONSTRAINT IF EXISTS chk_elections_time_window;
ALTER TABLE core.elections
  ADD CONSTRAINT chk_elections_time_window
  CHECK (close_at > open_at);

ALTER TABLE core.contests
  DROP CONSTRAINT IF EXISTS chk_contests_selection_bounds;
ALTER TABLE core.contests
  ADD CONSTRAINT chk_contests_selection_bounds
  CHECK (seats >= 1 AND min_selections >= 0 AND max_selections >= min_selections);

-- 4. Unique Index xử lý NULLS NOT DISTINCT (PostgreSQL 15+)
-- Bảo đảm vai trò toàn cục (election_id IS NULL) không bị gán trùng cho cùng (user_id, role_id)
ALTER TABLE core.user_roles
  DROP CONSTRAINT IF EXISTS uq_user_role_scope;
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_role_scope_nulls
  ON core.user_roles (user_id, role_id, election_id) NULLS NOT DISTINCT
  WHERE revoked_at IS NULL;

-- Bảo đảm dòng thống kê UNDERVOTE / OVERVOTE (candidate_id IS NULL) không bị trùng trong cùng kết quả
ALTER TABLE core.candidate_results
  DROP CONSTRAINT IF EXISTS uq_cand_result;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cand_result_nulls
  ON core.candidate_results (election_result_id, contest_id, candidate_id, selection_kind) NULLS NOT DISTINCT;
