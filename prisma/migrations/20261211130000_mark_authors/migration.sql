-- AlterTable
ALTER TABLE "Mark" ADD COLUMN     "decidedById" TEXT,
ADD COLUMN     "enteredById" TEXT;

-- AddForeignKey
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_enteredById_fkey" FOREIGN KEY ("enteredById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Nobody has decided on a draft yet: a score change clears the decision with it.
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_draft_undecided"
  CHECK ("status" <> 'DRAFT' OR "decidedById" IS NULL);

-- "Other" says nothing on its own, so it needs a note.
ALTER TABLE "Mark" ADD CONSTRAINT "Mark_other_needs_note"
  CHECK ("withheldReason" IS DISTINCT FROM 'OTHER' OR length(trim(coalesce("withheldNote", ''))) > 0);
