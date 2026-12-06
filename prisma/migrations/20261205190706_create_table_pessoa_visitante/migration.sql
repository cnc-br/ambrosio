-- CreateEnum
CREATE TYPE "tipoPessoaVisitante" AS ENUM ('PADRE', 'BISPO');

-- CreateTable
CREATE TABLE "pessoaVisitante" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(150) NOT NULL,
    "descricao" VARCHAR(255) NOT NULL,
    "tipo" "tipoPessoaVisitante" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "cadastradoPorId" TEXT,
    "atualizadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pessoaVisitante_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pessoaVisitante_ativo_idx" ON "pessoaVisitante"("ativo");

-- CreateIndex
CREATE INDEX "pessoaVisitante_tipo_idx" ON "pessoaVisitante"("tipo");

-- CreateIndex
CREATE INDEX "pessoaVisitante_cadastradoPorId_idx" ON "pessoaVisitante"("cadastradoPorId");

-- CreateIndex
CREATE INDEX "pessoaVisitante_atualizadoPorId_idx" ON "pessoaVisitante"("atualizadoPorId");

-- AddForeignKey
ALTER TABLE "pessoaVisitante" ADD CONSTRAINT "pessoaVisitante_cadastradoPorId_fkey" FOREIGN KEY ("cadastradoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoaVisitante" ADD CONSTRAINT "pessoaVisitante_atualizadoPorId_fkey" FOREIGN KEY ("atualizadoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
