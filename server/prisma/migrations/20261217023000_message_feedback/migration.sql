CREATE TYPE "MessageFeedback" AS ENUM ('LIKE', 'DISLIKE');

ALTER TABLE "Message"
ADD COLUMN "feedback" "MessageFeedback";
