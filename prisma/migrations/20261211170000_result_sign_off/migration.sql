-- AlterTable
ALTER TABLE "Mark" ADD COLUMN     "boardDate" DATE,
ADD COLUMN     "signedOffAt" TIMESTAMPTZ(3),
ADD COLUMN     "signedOffById" TEXT;

-- AddForeignKey
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_signedOffById_fkey" FOREIGN KEY ("signedOffById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Marks published before sign-off existed count as signed off when they were published;
-- who signed them off isn't known, so it stays null (as for imported records).
UPDATE "Mark" SET "signedOffAt" = "publishedAt", "boardDate" = ("publishedAt" AT TIME ZONE 'Europe/London')::date
WHERE "publishedAt" IS NOT NULL;

-- Hand-written rules (Prisma can't express CHECK constraints).
-- A sign-off has its time and board date together; a recorder only with a sign-off.
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_sign_off_complete"
  CHECK (("signedOffAt" IS NULL) = ("boardDate" IS NULL) AND ("signedOffById" IS NULL OR "signedOffAt" IS NOT NULL));
-- Nothing reaches students without exam-board sign-off.
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_published_signed_off"
  CHECK ("publishedAt" IS NULL OR "signedOffAt" IS NOT NULL);
