-- T19 — 외국어 영상의 한국어 자막 제작.

-- CreateEnum
CREATE TYPE "SubtitleJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'READY', 'FAILED');

-- AlterEnum
ALTER TYPE "NotifType" ADD VALUE 'SUBTITLE_DONE';
ALTER TYPE "NotifType" ADD VALUE 'SUBTITLE_FAILED';

-- AlterTable
ALTER TABLE "subtitle_track" ADD COLUMN "asset_id" TEXT,
ADD COLUMN "cues" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "edited_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "subtitle_job" (
    "id" TEXT NOT NULL,
    "episode_id" TEXT NOT NULL,
    "asset_id" TEXT NOT NULL,
    "source_language" VARCHAR(10) NOT NULL,
    "detected_language" VARCHAR(10),
    "target_language" VARCHAR(10) NOT NULL DEFAULT 'ko',
    "status" "SubtitleJobStatus" NOT NULL DEFAULT 'QUEUED',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "error_code" VARCHAR(40),
    "engine" VARCHAR(60),
    "lease_token" TEXT,
    "lease_expires_at" TIMESTAMP(3),
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subtitle_job_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subtitle_job_episode_id_key" ON "subtitle_job"("episode_id");

-- CreateIndex
CREATE INDEX "subtitle_job_status_requested_at_idx" ON "subtitle_job"("status", "requested_at");

-- AddForeignKey
ALTER TABLE "subtitle_job" ADD CONSTRAINT "subtitle_job_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
