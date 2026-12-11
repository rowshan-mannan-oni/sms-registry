-- AlterTable
ALTER TABLE "Assessment" ADD COLUMN     "briefUpdatedAt" TIMESTAMPTZ(3),
ADD COLUMN     "instructions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "publishedAt" TIMESTAMPTZ(3),
ALTER COLUMN "status" SET DEFAULT 'DRAFT';

-- CreateTable
CREATE TABLE "AssessmentAttachment" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentAttachment_storageKey_key" ON "AssessmentAttachment"("storageKey");

-- CreateIndex
CREATE INDEX "AssessmentAttachment_assessmentId_idx" ON "AssessmentAttachment"("assessmentId");

-- AddForeignKey
ALTER TABLE "AssessmentAttachment" ADD CONSTRAINT "AssessmentAttachment_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Everything that existed before drafts was already visible to students.
UPDATE "Assessment" SET "publishedAt" = "createdAt" WHERE "status" <> 'DRAFT';

-- A draft has never been published; anything students can see has been.
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_published_shape"
  CHECK (("status" = 'DRAFT') = ("publishedAt" IS NULL));

-- Keeps a stored brief from growing without limit (the form allows 20,000 characters).
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_instructions_length"
  CHECK (char_length("instructions") <= 20000);
