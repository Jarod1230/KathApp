-- CreateEnum
CREATE TYPE "LocationPrecision" AS ENUM ('exact', 'locality', 'region', 'country');

-- CreateEnum
CREATE TYPE "RecognitionTrack" AS ENUM ('alleged_phenomenon', 'cause_of_saints', 'other');

-- CreateEnum
CREATE TYPE "RecognitionStanding" AS ENUM ('under_examination', 'approved', 'cautioned', 'not_approved');

-- AlterEnum
ALTER TYPE "EntityType" ADD VALUE 'recognition';

-- AlterTable
ALTER TABLE "Miracle" ADD COLUMN     "countryCode" TEXT,
ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "locationPrecision" "LocationPrecision",
ADD COLUMN     "longitude" DECIMAL(9,6);

-- CreateTable
CREATE TABLE "Recognition" (
    "id" TEXT NOT NULL,
    "status" "PublishStatus" NOT NULL DEFAULT 'draft',
    "miracleId" TEXT NOT NULL,
    "track" "RecognitionTrack" NOT NULL,
    "standing" "RecognitionStanding" NOT NULL,
    "determination" TEXT,
    "decidedOn" TEXT,
    "citationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Recognition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Recognition_miracleId_idx" ON "Recognition"("miracleId");

-- CreateIndex
CREATE INDEX "Recognition_standing_idx" ON "Recognition"("standing");

-- CreateIndex
CREATE INDEX "Recognition_citationId_idx" ON "Recognition"("citationId");

-- CreateIndex
CREATE INDEX "Miracle_countryCode_idx" ON "Miracle"("countryCode");

-- AddForeignKey
ALTER TABLE "Recognition" ADD CONSTRAINT "Recognition_miracleId_fkey" FOREIGN KEY ("miracleId") REFERENCES "Miracle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recognition" ADD CONSTRAINT "Recognition_citationId_fkey" FOREIGN KEY ("citationId") REFERENCES "Citation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ADR 0006: the location invariants are checkable in plain SQL, so the
-- database enforces them as well as the write path. Prisma cannot express
-- CHECK constraints, which is why they live only here.
ALTER TABLE "Miracle" ADD CONSTRAINT "Miracle_coordinates_paired_check"
  CHECK (("latitude" IS NULL) = ("longitude" IS NULL));

ALTER TABLE "Miracle" ADD CONSTRAINT "Miracle_coordinates_range_check"
  CHECK (
    ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90)
    AND ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180)
  );

ALTER TABLE "Miracle" ADD CONSTRAINT "Miracle_coordinates_precision_check"
  CHECK ("latitude" IS NULL OR "locationPrecision" IS NOT NULL);

ALTER TABLE "Miracle" ADD CONSTRAINT "Miracle_country_code_check"
  CHECK ("countryCode" IS NULL OR "countryCode" ~ '^[A-Z]{2}$');
