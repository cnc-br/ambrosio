/*
  Warnings:

  - You are about to drop the `estadoCivil` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "estadoCivil" DROP CONSTRAINT "estadoCivil_atualizadoPorId_fkey";

-- DropForeignKey
ALTER TABLE "estadoCivil" DROP CONSTRAINT "estadoCivil_cadastradoPorId_fkey";

-- DropTable
DROP TABLE "estadoCivil";
