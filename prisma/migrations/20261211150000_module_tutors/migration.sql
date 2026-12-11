-- CreateTable
CREATE TABLE "ModuleTutor" (
    "moduleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedById" TEXT NOT NULL,

    CONSTRAINT "ModuleTutor_pkey" PRIMARY KEY ("moduleId","userId")
);

-- CreateIndex
CREATE INDEX "ModuleTutor_userId_idx" ON "ModuleTutor"("userId");

-- AddForeignKey
ALTER TABLE "ModuleTutor" ADD CONSTRAINT "ModuleTutor_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModuleTutor" ADD CONSTRAINT "ModuleTutor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModuleTutor" ADD CONSTRAINT "ModuleTutor_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
