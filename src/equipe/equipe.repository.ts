import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service.js';
import { Prisma } from 'src/prisma/generated-client.js';
import { PAROQUIA_BASICA_SELECT } from 'src/prisma/selects/paroquia.select.js';

export const EQUIPE_DETALHE_INCLUDE = {
  tipoEquipe: true,
  equipePessoas: { include: { pessoa: true } },
  equipeParoquias: {
    select: {
      paroquia: {
        select: PAROQUIA_BASICA_SELECT,
      },
    },
  },
} satisfies Prisma.equipeInclude;

export type CriarEquipeComVinculosInput = {
  descricao: string;
  numeroEquipeNaComunidade: number;
  responsavelId: number;
  tipoEquipeId: number;
  observacao?: string;
  pessoas: { id: number }[];
  paroquias: number[];
};

export type FiltrosListagemEquipes = {
  paroquiaId?: number;
  tipoEquipeId?: number;
};

export type AtualizarEquipeComVinculosInput = {
  descricao: string;
  numeroEquipeNaComunidade: number;
  responsavelId: number;
  tipoEquipeId?: number;
  observacao?: string;
  pessoas: { id: number }[];
  paroquias: number[];
};

@Injectable()
export class EquipeRepository {
  constructor(private readonly prisma: PrismaService) {}

  findManyParaListagem(filtros: FiltrosListagemEquipes = {}) {
    const where: Prisma.equipeWhereInput = {};

    if (filtros.paroquiaId) {
      where.equipeParoquias = { some: { paroquiaId: filtros.paroquiaId } };
    }

    if (filtros.tipoEquipeId) {
      where.tipoEquipeId = filtros.tipoEquipeId;
    }

    return this.prisma.equipe.findMany({
      ...(Object.keys(where).length > 0 ? { where } : {}),
      include: EQUIPE_DETALHE_INCLUDE,
    });
  }

  findDetalhadoPorId(id: number) {
    return this.prisma.equipe.findUnique({
      where: { id },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  }

  findUniqueOrThrowPorId(id: number) {
    return this.prisma.equipe.findUniqueOrThrow({
      where: { id },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  }

  findEquipeComParoquias(id: number) {
    return this.prisma.equipe.findUnique({
      where: { id },
      select: {
        id: true,
        numeroEquipeNaComunidade: true,
        equipeParoquias: {
          select: { paroquiaId: true },
        },
      },
    });
  }

  /**
   * Retorna o vínculo ativo mais recente da pessoa com uma comunidade, com o
   * número da comunidade e a paróquia usados na descrição da equipe.
   */
  findComunidadeAtivaDaPessoa(pessoaId: number) {
    return this.prisma.comunidadePessoa.findFirst({
      where: { pessoaId, dataSaida: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        comunidade: {
          select: {
            numeroDaComunidade: true,
            paroquia: { select: { id: true, descricao: true } },
          },
        },
      },
    });
  }

  /**
   * Conta comunidades que têm a equipe como equipe atual (`comunidade.equipeId`).
   * Enquanto houver vínculo, a equipe não pode ser excluída (CO-003/EQ-003).
   */
  contarComunidadesVinculadas(equipeId: number) {
    return this.prisma.comunidade.count({ where: { equipeId } });
  }

  findParoquiaNoEscopo(
    paroquiaId: number,
    escopo: Prisma.paroquiaWhereInput,
  ) {
    return this.prisma.paroquia.findFirst({
      where: { AND: [{ id: paroquiaId }, escopo] },
      select: { id: true },
    });
  }

  findParoquiaPorId(paroquiaId: number) {
    return this.prisma.paroquia.findUnique({
      where: { id: paroquiaId },
      select: { id: true },
    });
  }

  create(data: Prisma.equipeUncheckedCreateInput) {
    return this.prisma.equipe.create({ data });
  }

  update(id: number, data: Prisma.equipeUncheckedUpdateInput) {
    return this.prisma.equipe.update({
      where: { id },
      data,
    });
  }

  deletePorId(id: number) {
    return this.prisma.equipe.delete({ where: { id } });
  }

  removeComVinculos(id: number) {
    return this.prisma.$transaction(async (tx) => {
      await tx.equipePessoa.deleteMany({ where: { equipeId: id } });
      await tx.equipeParoquia.deleteMany({ where: { equipeId: id } });
      return tx.equipe.delete({ where: { id } });
    });
  }

  criarComVinculos(
    dados: CriarEquipeComVinculosInput,
    userId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const equipe = await tx.equipe.create({
        data: {
          descricao: dados.descricao,
          numeroEquipeNaComunidade: dados.numeroEquipeNaComunidade,
          responsavelId: dados.responsavelId,
          tipoEquipeId: dados.tipoEquipeId,
          observacao: dados.observacao,
          cadastradoPorId: userId ?? null,
          atualizadoPorId: userId ?? null,
        },
      });

      await this.sincronizarPessoas(
        tx,
        equipe.id,
        equipe.descricao,
        dados.pessoas,
        userId,
      );
      await this.sincronizarParoquias(tx, equipe.id, dados.paroquias, userId);

      return tx.equipe.findUniqueOrThrow({
        where: { id: equipe.id },
        include: EQUIPE_DETALHE_INCLUDE,
      });
    });
  }

  atualizarComVinculos(
    id: number,
    dados: AtualizarEquipeComVinculosInput,
    userId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const equipe = await tx.equipe.update({
        where: { id },
        data: {
          descricao: dados.descricao,
          numeroEquipeNaComunidade: dados.numeroEquipeNaComunidade,
          responsavelId: dados.responsavelId,
          observacao: dados.observacao,
          tipoEquipeId: dados.tipoEquipeId,
          ...(userId ? { atualizadoPorId: userId } : {}),
        },
      });

      await this.sincronizarPessoas(
        tx,
        id,
        equipe.descricao,
        dados.pessoas,
        userId,
      );
      await this.sincronizarParoquias(tx, id, dados.paroquias, userId);

      return tx.equipe.findUniqueOrThrow({
        where: { id },
        include: EQUIPE_DETALHE_INCLUDE,
      });
    });
  }

  private async sincronizarPessoas(
    tx: Prisma.TransactionClient,
    equipeId: number,
    descricaoEquipe: string,
    pessoas: { id: number }[],
    userId?: string,
  ) {
    for (const pessoa of pessoas) {
      await tx.equipePessoa.upsert({
        where: {
          equipeId_pessoaId: {
            equipeId,
            pessoaId: pessoa.id,
          },
        },
        update: {
          observacao: `Equipe/Pessoa de: ${descricaoEquipe}`,
          ...(userId ? { atualizadoPorId: userId } : {}),
        },
        create: {
          equipeId,
          pessoaId: pessoa.id,
          observacao: `Equipe/Pessoa de: ${descricaoEquipe}`,
          cadastradoPorId: userId ?? null,
          atualizadoPorId: userId ?? null,
        },
      });
    }
  }

  /**
   * Substitui o conjunto de paróquias da equipe: remove os vínculos ausentes e
   * cria apenas os novos, preservando autoria e `createdAt` dos mantidos.
   */
  private async sincronizarParoquias(
    tx: Prisma.TransactionClient,
    equipeId: number,
    paroquiaIds: number[],
    userId?: string,
  ) {
    const atuais = await tx.equipeParoquia.findMany({
      where: { equipeId },
      select: { paroquiaId: true },
    });
    const atuaisIds = atuais.map((vinculo) => vinculo.paroquiaId);

    const remover = atuaisIds.filter((id) => !paroquiaIds.includes(id));
    const adicionar = paroquiaIds.filter((id) => !atuaisIds.includes(id));

    if (remover.length > 0) {
      await tx.equipeParoquia.deleteMany({
        where: { equipeId, paroquiaId: { in: remover } },
      });
    }

    if (adicionar.length > 0) {
      await tx.equipeParoquia.createMany({
        data: adicionar.map((paroquiaId) => ({
          equipeId,
          paroquiaId,
          cadastradoPorId: userId ?? null,
          atualizadoPorId: userId ?? null,
        })),
      });
    }
  }
}
