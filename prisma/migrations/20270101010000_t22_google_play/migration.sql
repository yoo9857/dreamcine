-- T22 — Google 로그인, Google Play 구독, 시청·알림 보너스. 추가만 하고 기존 값은 바꾸지 않는다.

-- AlterEnum
ALTER TYPE "PointEntryKind" ADD VALUE 'MISSION';

-- CreateEnum
CREATE TYPE "StoreKind" AS ENUM ('APP_STORE', 'PLAY_STORE');

-- AlterTable
ALTER TABLE "membership" ADD COLUMN     "purchase_token" TEXT,
ADD COLUMN     "store" "StoreKind" NOT NULL DEFAULT 'APP_STORE';

-- CreateTable
CREATE TABLE "watch_day" (
    "user_id" TEXT NOT NULL,
    "day" CHAR(10) NOT NULL,
    "watched_sec" INTEGER NOT NULL DEFAULT 0,
    "home_sec" INTEGER NOT NULL DEFAULT 0,
    "counted_until" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "watch_day_pkey" PRIMARY KEY ("user_id","day")
);

-- AddForeignKey
ALTER TABLE "watch_day" ADD CONSTRAINT "watch_day_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
