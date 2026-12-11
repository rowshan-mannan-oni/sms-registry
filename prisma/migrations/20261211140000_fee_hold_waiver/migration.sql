-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "feeHoldWaivedAt" TIMESTAMPTZ(3),
ADD COLUMN     "feeHoldWaivedById" TEXT;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_feeHoldWaivedById_fkey" FOREIGN KEY ("feeHoldWaivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A waiver always says who turned it on and when.
ALTER TABLE "Student" ADD CONSTRAINT "Student_fee_hold_waiver_complete"
  CHECK (("feeHoldWaivedAt" IS NULL) = ("feeHoldWaivedById" IS NULL));
