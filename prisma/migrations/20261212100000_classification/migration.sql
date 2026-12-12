-- AlterTable
ALTER TABLE "Assessment" ADD COLUMN     "weight" INTEGER;

-- AlterTable
ALTER TABLE "Module" ADD COLUMN     "credits" INTEGER NOT NULL DEFAULT 15;

-- A weight is a percentage of the module mark; credits weight a module in the degree.
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_weight_range" CHECK ("weight" BETWEEN 1 AND 100);
ALTER TABLE "Module" ADD CONSTRAINT "Module_credits_positive" CHECK ("credits" > 0);
