-- T19 — 크리에이터가 직접 만드는 자막. 공개하기 전까지 시청자에게 보이지 않는다.
-- 이미 있는 자막은 모두 공개된 채로 남는다.

-- AlterTable
ALTER TABLE "subtitle_track" ADD COLUMN "is_published" BOOLEAN NOT NULL DEFAULT true;
