-- CreateTable
CREATE TABLE "bispo" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "tituloEclesial" VARCHAR(50) NOT NULL,
    "dataNascimento" TIMESTAMP(3),
    "funcaoNaDiocese" VARCHAR(100) NOT NULL,
    "numeroTelefone" VARCHAR(20),
    "tipoTelefone" VARCHAR(20),
    "email" VARCHAR(100),
    "observacao" VARCHAR(250),
    "pessoaId" INTEGER,
    "cadastradoPorId" TEXT,
    "atualizadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bispo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "presbitero" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "funcaoParoquial" VARCHAR(50) NOT NULL,
    "dataNascimento" TIMESTAMP(3),
    "numeroTelefone" VARCHAR(20),
    "tipoTelefone" VARCHAR(20),
    "email" VARCHAR(100),
    "observacao" VARCHAR(250),
    "pessoaId" INTEGER,
    "cadastradoPorId" TEXT,
    "atualizadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presbitero_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bispo_cadastradoPorId_idx" ON "bispo"("cadastradoPorId");

-- CreateIndex
CREATE INDEX "bispo_atualizadoPorId_idx" ON "bispo"("atualizadoPorId");

-- CreateIndex
CREATE INDEX "presbitero_cadastradoPorId_idx" ON "presbitero"("cadastradoPorId");

-- CreateIndex
CREATE INDEX "presbitero_atualizadoPorId_idx" ON "presbitero"("atualizadoPorId");

-- AddForeignKey
ALTER TABLE "bispo" ADD CONSTRAINT "bispo_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bispo" ADD CONSTRAINT "bispo_cadastradoPorId_fkey" FOREIGN KEY ("cadastradoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bispo" ADD CONSTRAINT "bispo_atualizadoPorId_fkey" FOREIGN KEY ("atualizadoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presbitero" ADD CONSTRAINT "presbitero_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presbitero" ADD CONSTRAINT "presbitero_cadastradoPorId_fkey" FOREIGN KEY ("cadastradoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presbitero" ADD CONSTRAINT "presbitero_atualizadoPorId_fkey" FOREIGN KEY ("atualizadoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
