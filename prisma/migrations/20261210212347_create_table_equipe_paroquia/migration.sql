-- CreateTable
CREATE TABLE "equipeParoquia" (
    "id" SERIAL NOT NULL,
    "equipeId" INTEGER NOT NULL,
    "paroquiaId" INTEGER NOT NULL,
    "observacao" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cadastradoPorId" TEXT,
    "atualizadoPorId" TEXT,

    CONSTRAINT "equipeParoquia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "equipeParoquia_equipeId_idx" ON "equipeParoquia"("equipeId");

-- CreateIndex
CREATE INDEX "equipeParoquia_paroquiaId_idx" ON "equipeParoquia"("paroquiaId");

-- CreateIndex
CREATE INDEX "equipeParoquia_cadastradoPorId_idx" ON "equipeParoquia"("cadastradoPorId");

-- CreateIndex
CREATE INDEX "equipeParoquia_atualizadoPorId_idx" ON "equipeParoquia"("atualizadoPorId");

-- CreateIndex
CREATE UNIQUE INDEX "equipeParoquia_equipeId_paroquiaId_key" ON "equipeParoquia"("equipeId", "paroquiaId");

-- AddForeignKey
ALTER TABLE "equipeParoquia" ADD CONSTRAINT "equipeParoquia_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipeParoquia" ADD CONSTRAINT "equipeParoquia_paroquiaId_fkey" FOREIGN KEY ("paroquiaId") REFERENCES "paroquia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipeParoquia" ADD CONSTRAINT "equipeParoquia_cadastradoPorId_fkey" FOREIGN KEY ("cadastradoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipeParoquia" ADD CONSTRAINT "equipeParoquia_atualizadoPorId_fkey" FOREIGN KEY ("atualizadoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
