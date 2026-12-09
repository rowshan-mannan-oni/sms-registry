-- AlterTable
ALTER TABLE "StatusChange" ADD COLUMN     "changedById" TEXT;

-- AddForeignKey
ALTER TABLE "StatusChange" ADD CONSTRAINT "StatusChange_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Deferral and withdrawal always record why (the app checks this too).
ALTER TABLE "StatusChange"
  ADD CONSTRAINT "StatusChange_reason_required" CHECK (
    "toStatus" NOT IN ('DEFERRED', 'WITHDRAWN') OR btrim(coalesce("reason", '')) <> ''
  );
