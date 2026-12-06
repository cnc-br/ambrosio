-- AlterTable
ALTER TABLE "pessoaVisitante" ADD COLUMN     "dioceseId" INTEGER,
ADD COLUMN     "paroquiaId" INTEGER;

-- CreateIndex
CREATE INDEX "pessoaVisitante_dioceseId_idx" ON "pessoaVisitante"("dioceseId");

-- CreateIndex
CREATE INDEX "pessoaVisitante_paroquiaId_idx" ON "pessoaVisitante"("paroquiaId");

-- AddForeignKey
ALTER TABLE "pessoaVisitante" ADD CONSTRAINT "pessoaVisitante_dioceseId_fkey" FOREIGN KEY ("dioceseId") REFERENCES "diocese"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoaVisitante" ADD CONSTRAINT "pessoaVisitante_paroquiaId_fkey" FOREIGN KEY ("paroquiaId") REFERENCES "paroquia"("id") ON DELETE SET NULL ON UPDATE CASCADE;
