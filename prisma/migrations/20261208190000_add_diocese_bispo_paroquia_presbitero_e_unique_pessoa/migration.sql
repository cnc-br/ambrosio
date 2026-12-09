-- AlterTable
ALTER TABLE "bispo" ADD COLUMN     "dioceseId" INTEGER;

-- AlterTable
ALTER TABLE "presbitero" ADD COLUMN     "paroquiaId" INTEGER;

-- CreateIndex
CREATE INDEX "bispo_dioceseId_idx" ON "bispo"("dioceseId");

-- CreateIndex
CREATE UNIQUE INDEX "bispo_pessoaId_key" ON "bispo"("pessoaId");

-- CreateIndex
CREATE INDEX "presbitero_paroquiaId_idx" ON "presbitero"("paroquiaId");

-- CreateIndex
CREATE UNIQUE INDEX "presbitero_pessoaId_key" ON "presbitero"("pessoaId");

-- AddForeignKey
ALTER TABLE "bispo" ADD CONSTRAINT "bispo_dioceseId_fkey" FOREIGN KEY ("dioceseId") REFERENCES "diocese"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presbitero" ADD CONSTRAINT "presbitero_paroquiaId_fkey" FOREIGN KEY ("paroquiaId") REFERENCES "paroquia"("id") ON DELETE SET NULL ON UPDATE CASCADE;