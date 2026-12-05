-- 001_schemas_and_roles.sql
-- Tạo 4 schema tách biệt và các DB role theo nguyên tắc đặc quyền tối thiểu.
-- Chạy bởi tài khoản quản trị cụm PostgreSQL (migrator/superuser) trước khi cấp kết nối cho ứng dụng.

CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS registry;
CREATE SCHEMA IF NOT EXISTS ballotbox;
CREATE SCHEMA IF NOT EXISTS audit;

-- Thu hồi quyền mặc định trên public
REVOKE ALL ON SCHEMA public FROM PUBLIC;

-- Tạo các role dịch vụ (NOLOGIN dùng làm group role hoặc cấp LOGIN + PASSWORD khi triển khai)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_core') THEN
    CREATE ROLE app_core NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_registry') THEN
    CREATE ROLE app_registry NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_cast') THEN
    CREATE ROLE app_cast NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_tally') THEN
    CREATE ROLE app_tally NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_audit_writer') THEN
    CREATE ROLE app_audit_writer NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_audit_reader') THEN
    CREATE ROLE app_audit_reader NOLOGIN;
  END IF;
END
$$;

-- 1. app_core (API Server chính): đọc/ghi core, KHÔNG có quyền trên ballotbox hay registry
GRANT USAGE ON SCHEMA core TO app_core;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA core TO app_core;
ALTER DEFAULT PRIVILEGES IN SCHEMA core GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_core;

-- 2. app_registry (Module voter-roll & credentials): chỉ truy cập registry
GRANT USAGE ON SCHEMA registry TO app_registry;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA registry TO app_registry;
ALTER DEFAULT PRIVILEGES IN SCHEMA registry GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_registry;

-- 3. app_cast (Cast Gateway): CHỈ INSERT/SELECT trên ballotbox, KHÔNG UPDATE/DELETE, KHÔNG truy cập registry
GRANT USAGE ON SCHEMA ballotbox TO app_cast;
GRANT SELECT, INSERT ON ballotbox.ballots, ballotbox.spent_tokens TO app_cast;

-- 4. app_tally (Tally Worker cô lập): CHỈ ĐỌC ballotbox, GHI kết quả vào core, KHÔNG truy cập registry
GRANT USAGE ON SCHEMA ballotbox TO app_tally;
GRANT SELECT ON ALL TABLES IN SCHEMA ballotbox TO app_tally;
GRANT INSERT ON ballotbox.ballot_selections TO app_tally;
GRANT USAGE ON SCHEMA core TO app_tally;
GRANT SELECT ON core.elections, core.contests, core.candidates TO app_tally;
GRANT SELECT, INSERT, UPDATE ON core.election_results, core.candidate_results TO app_tally;

-- 5. app_audit_writer & app_audit_reader (Nhật ký kiểm toán chỉ thêm)
GRANT USAGE ON SCHEMA audit TO app_audit_writer;
GRANT INSERT, SELECT ON audit.audit_logs TO app_audit_writer;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA audit TO app_audit_writer;

GRANT USAGE ON SCHEMA audit TO app_audit_reader;
GRANT SELECT ON audit.audit_logs TO app_audit_reader;
