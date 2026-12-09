-- AlterTable
ALTER TABLE "bispo" ALTER COLUMN "tituloEclesial" DROP NOT NULL,
ALTER COLUMN "funcaoNaDiocese" DROP NOT NULL;

-- AlterTable
ALTER TABLE "presbitero" ADD COLUMN     "nomeConhecido" VARCHAR(100),
ALTER COLUMN "funcaoParoquial" DROP NOT NULL;
