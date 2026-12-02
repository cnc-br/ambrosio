-- CreateEnum
CREATE TYPE "parteEtapaEnum" AS ENUM ('PRE_CATECUMENATO', 'CATECUMENATO', 'ELEICAO');

-- AlterTable
ALTER TABLE "etapa" ADD COLUMN     "parteEtapa" "parteEtapaEnum" NOT NULL DEFAULT 'PRE_CATECUMENATO';
