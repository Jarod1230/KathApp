-- CreateEnum
CREATE TYPE "ImageVariant" AS ENUM ('thumb', 'large');

-- AlterEnum
ALTER TYPE "EntityType" ADD VALUE 'image';

-- CreateTable
CREATE TABLE "Image" (
    "id" TEXT NOT NULL,
    "status" "PublishStatus" NOT NULL DEFAULT 'draft',
    "subjectType" "EntityType" NOT NULL,
    "subjectId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "sourceUrl" TEXT NOT NULL,
    "commonsFile" TEXT,
    "creator" TEXT,
    "license" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImageFile" (
    "imageId" TEXT NOT NULL,
    "variant" "ImageVariant" NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImageFile_pkey" PRIMARY KEY ("imageId","variant")
);

-- CreateIndex
CREATE INDEX "Image_subjectType_subjectId_idx" ON "Image"("subjectType", "subjectId");

-- AddForeignKey
ALTER TABLE "ImageFile" ADD CONSTRAINT "ImageFile_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "Image"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- ADR 0007: invariants plain SQL can check. Prisma cannot express CHECK
-- constraints, so they live only here. The license list and the creator rule
-- stay in the write path (parseImageLicense), so a new CC version is not a
-- migration.
ALTER TABLE "Image" ADD CONSTRAINT "Image_subject_type_check"
  CHECK ("subjectType" IN ('saint', 'miracle'));

ALTER TABLE "Image" ADD CONSTRAINT "Image_position_check"
  CHECK ("position" >= 0);

-- Never SVG: it can carry script and would be served from the API's origin.
ALTER TABLE "ImageFile" ADD CONSTRAINT "ImageFile_mime_type_check"
  CHECK ("mimeType" IN ('image/jpeg', 'image/png', 'image/webp'));
