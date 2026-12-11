-- Staff split into Registry and Academic. Renaming keeps every existing staff login as Registry.
ALTER TYPE "Role" RENAME VALUE 'STAFF' TO 'REGISTRY';
ALTER TYPE "Role" ADD VALUE 'ACADEMIC' BEFORE 'STUDENT';

-- Any staff role has a name and no student link. Written as "not a student" because a new
-- enum value can't be used in the same transaction that adds it.
ALTER TABLE "User" DROP CONSTRAINT "User_role_shape";
ALTER TABLE "User"
  ADD CONSTRAINT "User_role_shape" CHECK (
    ("role" <> 'STUDENT' AND "name" IS NOT NULL AND "studentId" IS NULL) OR
    ("role" = 'STUDENT' AND "name" IS NULL AND "studentId" IS NOT NULL)
  );
