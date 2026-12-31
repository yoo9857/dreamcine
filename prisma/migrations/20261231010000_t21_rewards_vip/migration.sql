-- T21 — VIP 구독, 포인트, 출석, 룰렛, 광고 보상. 추가만 하고 기존 표의 값은 바꾸지 않는다.

-- CreateEnum
CREATE TYPE "PointEntryKind" AS ENUM ('ATTENDANCE', 'ROULETTE', 'AD_REWARD', 'EPISODE_UNLOCK');

-- CreateEnum
CREATE TYPE "EpisodeUnlockSource" AS ENUM ('FREE', 'POINTS');

-- CreateEnum
CREATE TYPE "StoreEnvironment" AS ENUM ('PRODUCTION', 'SANDBOX');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "vip_until" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "point_wallet" (
    "user_id" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "free_used" INTEGER NOT NULL DEFAULT 0,
    "streak_day" INTEGER NOT NULL DEFAULT 0,
    "last_attended_day" CHAR(10),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "point_wallet_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "point_entry" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "key" VARCHAR(120) NOT NULL,
    "kind" "PointEntryKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "day" CHAR(10) NOT NULL,
    "episode_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "point_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "episode_unlock" (
    "user_id" TEXT NOT NULL,
    "episode_id" TEXT NOT NULL,
    "source" "EpisodeUnlockSource" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "episode_unlock_pkey" PRIMARY KEY ("user_id","episode_id")
);

-- CreateTable
CREATE TABLE "membership" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "original_transaction_id" VARCHAR(64) NOT NULL,
    "product_id" VARCHAR(120) NOT NULL,
    "environment" "StoreEnvironment" NOT NULL,
    "purchased_at" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "will_renew" BOOLEAN NOT NULL DEFAULT true,
    "signed_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "membership_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "point_entry_user_id_day_kind_idx" ON "point_entry"("user_id", "day", "kind");

-- CreateIndex
CREATE INDEX "point_entry_user_id_created_at_id_idx" ON "point_entry"("user_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "point_entry_episode_id_idx" ON "point_entry"("episode_id");

-- CreateIndex
CREATE UNIQUE INDEX "point_entry_user_id_key_key" ON "point_entry"("user_id", "key");

-- CreateIndex
CREATE INDEX "episode_unlock_episode_id_idx" ON "episode_unlock"("episode_id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_original_transaction_id_key" ON "membership"("original_transaction_id");

-- CreateIndex
CREATE INDEX "membership_user_id_expires_at_idx" ON "membership"("user_id", "expires_at");

-- AddForeignKey
ALTER TABLE "point_wallet" ADD CONSTRAINT "point_wallet_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_entry" ADD CONSTRAINT "point_entry_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_entry" ADD CONSTRAINT "point_entry_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episode"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "episode_unlock" ADD CONSTRAINT "episode_unlock_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "episode_unlock" ADD CONSTRAINT "episode_unlock_episode_id_fkey" FOREIGN KEY ("episode_id") REFERENCES "episode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 코드가 틀려도 포인트가 0보다 작아지지 않는다.
ALTER TABLE "point_wallet" ADD CONSTRAINT "point_wallet_not_negative" CHECK ("balance" >= 0 AND "free_used" >= 0);
