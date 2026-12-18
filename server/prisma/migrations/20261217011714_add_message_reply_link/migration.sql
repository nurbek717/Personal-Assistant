-- Add metadata and an idempotent link from each assistant reply to its user message.
ALTER TABLE "Message"
ADD COLUMN "metadata" JSONB,
ADD COLUMN "replyToId" TEXT;

CREATE UNIQUE INDEX "Message_replyToId_key" ON "Message"("replyToId");

ALTER TABLE "Message"
ADD CONSTRAINT "Message_replyToId_fkey"
FOREIGN KEY ("replyToId") REFERENCES "Message"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
