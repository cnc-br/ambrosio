-- AlterTable
ALTER TABLE "equipe" ADD COLUMN     "numeroEquipeNaComunidade" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "responsavelId" INTEGER,
ALTER COLUMN "descricao" SET DATA TYPE VARCHAR(200);

-- CreateIndex
CREATE INDEX "equipe_responsavelId_idx" ON "equipe"("responsavelId");

-- AddForeignKey
ALTER TABLE "equipe" ADD CONSTRAINT "equipe_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
