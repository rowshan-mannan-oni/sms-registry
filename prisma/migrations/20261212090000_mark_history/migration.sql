-- CreateEnum
CREATE TYPE "MarkAction" AS ENUM ('ENTERED', 'CHANGED', 'CLEARED', 'SIGNED_OFF', 'PUBLISHED', 'WITHHELD', 'LIFTED');

-- CreateTable
CREATE TABLE "MarkEvent" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "action" "MarkAction" NOT NULL,
    "fromScore" INTEGER,
    "toScore" INTEGER,
    "withheldReason" "WithholdReason",
    "withheldNote" TEXT,
    "boardDate" DATE,
    "actorId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarkEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarkEvent_studentId_assessmentId_at_idx" ON "MarkEvent"("studentId", "assessmentId", "at");

-- CreateIndex
CREATE INDEX "MarkEvent_assessmentId_at_idx" ON "MarkEvent"("assessmentId", "at");

-- AddForeignKey
ALTER TABLE "MarkEvent" ADD CONSTRAINT "MarkEvent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarkEvent" ADD CONSTRAINT "MarkEvent_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarkEvent" ADD CONSTRAINT "MarkEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written rules (Prisma can't express CHECK constraints or triggers).
-- Each action carries exactly the details it needs.
ALTER TABLE "MarkEvent" ADD CONSTRAINT "MarkEvent_shape" CHECK (
  CASE "action"
    WHEN 'ENTERED' THEN "fromScore" IS NULL AND "toScore" IS NOT NULL
    WHEN 'CHANGED' THEN "fromScore" IS NOT NULL AND "toScore" IS NOT NULL AND "fromScore" <> "toScore"
    WHEN 'CLEARED' THEN "fromScore" IS NOT NULL AND "toScore" IS NULL
    ELSE "fromScore" IS NULL AND "toScore" IS NULL
  END
  AND ("withheldReason" IS NOT NULL) = ("action" = 'WITHHELD')
  AND ("withheldNote" IS NULL OR "action" = 'WITHHELD')
  AND ("boardDate" IS NOT NULL) = ("action" = 'SIGNED_OFF')
);
ALTER TABLE "MarkEvent" ADD CONSTRAINT "MarkEvent_score_range"
  CHECK ("fromScore" BETWEEN 0 AND 100 AND "toScore" BETWEEN 0 AND 100);

-- History is append-only: nothing may change or remove an event (TRUNCATE, used only by
-- the demo seed, is a separate privilege and doesn't fire row triggers).
CREATE FUNCTION "mark_event_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Mark history is append-only' USING ERRCODE = 'check_violation';
END;
$$;
CREATE TRIGGER "MarkEvent_append_only" BEFORE UPDATE OR DELETE ON "MarkEvent"
  FOR EACH ROW EXECUTE FUNCTION "mark_event_append_only"();
