-- CreateEnum
CREATE TYPE "RecognitionAuthority" AS ENUM ('holy_see', 'diocesan');

-- AlterTable
ALTER TABLE "Recognition" ADD COLUMN "authorityLevel" "RecognitionAuthority";
