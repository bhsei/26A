-- Read-only role for the matching service and the Neo4j sync. It sees only the
-- data needed for ranking: no emails, names, password hashes, messages,
-- applications or recruiter decisions.
--
-- The role cannot sign in until each environment gives it a password (see
-- src/backend/README.md); passwords are never committed. Roles belong to the
-- whole PostgreSQL server, so the role may already exist.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'matching_readonly') THEN
    CREATE ROLE "matching_readonly" NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA "public" TO "matching_readonly";
GRANT SELECT ON "companies", "cards", "tags", "card_tags", "candidate_profiles", "candidate_tags" TO "matching_readonly";
GRANT SELECT ("id", "role") ON "users" TO "matching_readonly";
GRANT SELECT ("id", "candidate_id", "card_id", "action", "created_at") ON "swipes" TO "matching_readonly";
