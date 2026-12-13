-- Optional, current-call-only producer decision. Existing channels stay unchanged.
ALTER TABLE "Show" ADD COLUMN "currentVerdict" JSONB;
