-- AlterTable
ALTER TABLE "Assessment" ADD COLUMN     "deadlineMovedAt" TIMESTAMPTZ(3),
ADD COLUMN     "deadlineMovedById" TEXT;

-- CreateTable
CREATE TABLE "Extension" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "deadline" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    "grantedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grantedById" TEXT NOT NULL,

    CONSTRAINT "Extension_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Extension_assessmentId_idx" ON "Extension"("assessmentId");

-- CreateIndex
CREATE UNIQUE INDEX "Extension_studentId_assessmentId_key" ON "Extension"("studentId", "assessmentId");

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_deadlineMovedById_fkey" FOREIGN KEY ("deadlineMovedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written rules (Prisma can't express CHECK constraints).
-- Who moved the deadline is recorded with when, or neither.
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_deadline_moved_complete"
  CHECK (("deadlineMovedAt" IS NULL) = ("deadlineMovedById" IS NULL));
-- A reason is optional, but never an empty string.
ALTER TABLE "Extension" ADD CONSTRAINT "Extension_reason_not_blank"
  CHECK ("reason" IS NULL OR btrim("reason") <> '');
