-- New assessments start as drafts that students can't see. Its own migration:
-- Postgres won't use a new enum value in the transaction that adds it.
ALTER TYPE "AssessmentStatus" ADD VALUE 'DRAFT' BEFORE 'OPEN';
