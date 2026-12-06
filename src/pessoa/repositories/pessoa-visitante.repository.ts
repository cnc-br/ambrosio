import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service.js';
import { Prisma } from 'src/prisma/generated-client.js';
import { DIOCESE_SELECT } from 'src/prisma/selects/diocese.select.js';
import { PAROQUIA_SELECT } from 'src/prisma/selects/paroquia.select.js';

export const PESSOA_VISITANTE_INCLUDE = {
  diocese: { select: DIOCESE_SELECT },
  paroquia: { select: PAROQUIA_SELECT },
} satisfies Prisma.pessoaVisitanteInclude;

export type PessoaVisitanteComLocal = Prisma.pessoaVisitanteGetPayload<{
  include: typeof PESSOA_VISITANTE_INCLUDE;
}>;

@Injectable()
export class PessoaVisitanteRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.pessoaVisitanteUncheckedCreateInput) {
    return this.prisma.pessoaVisitante.create({
      data,
      include: PESSOA_VISITANTE_INCLUDE,
    });
  }

  findAtivoPorIdOrThrow(id: number) {
    return this.prisma.pessoaVisitante.findFirstOrThrow({
      where: { id, ativo: true },
      include: PESSOA_VISITANTE_INCLUDE,
    });
  }

  findPorId(id: number) {
    return this.prisma.pessoaVisitante.findUnique({ where: { id } });
  }

  updatePorId(id: number, data: Prisma.pessoaVisitanteUncheckedUpdateInput) {
    return this.prisma.pessoaVisitante.update({
      where: { id },
      data,
      include: PESSOA_VISITANTE_INCLUDE,
    });
  }

  findManyAtivos({ take }: { take: number }) {
    return this.prisma.pessoaVisitante.findMany({
      where: { ativo: true },
      take,
      orderBy: { createdAt: 'desc' },
      include: PESSOA_VISITANTE_INCLUDE,
    });
  }

  findDioceseOrThrow(id: number) {
    return this.prisma.diocese.findUniqueOrThrow({
      where: { id },
      select: DIOCESE_SELECT,
    });
  }

  findParoquiaOrThrow(id: number) {
    return this.prisma.paroquia.findUniqueOrThrow({
      where: { id },
      select: PAROQUIA_SELECT,
    });
  }
}
