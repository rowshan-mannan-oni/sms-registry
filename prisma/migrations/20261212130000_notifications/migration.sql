-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('ASSESSMENT_PUBLISHED', 'DEADLINE_MOVED', 'EXTENSION_GRANTED', 'MARKS_PUBLISHED', 'COMMENT_QUESTION', 'COMMENT_REPLY', 'MARKS_SIGNED_OFF');

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3),

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_id_idx" ON "Notification"("userId", "createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: comment notifications name who posted (and only they do), and nobody is
-- notified about their own post.
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actor_shape" CHECK (
  ("actorId" IS NOT NULL) = ("kind" IN ('COMMENT_QUESTION', 'COMMENT_REPLY'))
  AND ("actorId" IS NULL OR "actorId" <> "userId")
);
