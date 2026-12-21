-- AlterTable
ALTER TABLE "comunidade" ADD COLUMN     "equipeId" INTEGER;

-- CreateIndex
CREATE INDEX "comunidade_equipeId_idx" ON "comunidade"("equipeId");

-- AddForeignKey
ALTER TABLE "comunidade" ADD CONSTRAINT "comunidade_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
