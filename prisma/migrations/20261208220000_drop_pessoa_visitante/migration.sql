-- DropForeignKey
ALTER TABLE "pessoaVisitante" DROP CONSTRAINT "pessoaVisitante_atualizadoPorId_fkey";

-- DropForeignKey
ALTER TABLE "pessoaVisitante" DROP CONSTRAINT "pessoaVisitante_cadastradoPorId_fkey";

-- DropForeignKey
ALTER TABLE "pessoaVisitante" DROP CONSTRAINT "pessoaVisitante_dioceseId_fkey";

-- DropForeignKey
ALTER TABLE "pessoaVisitante" DROP CONSTRAINT "pessoaVisitante_paroquiaId_fkey";

-- DropTable
DROP TABLE "pessoaVisitante";

-- DropEnum
DROP TYPE "tipoPessoaVisitante";

