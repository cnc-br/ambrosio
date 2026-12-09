import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service.js';
import { Prisma } from 'src/prisma/generated-client.js';
import { PAROQUIA_SELECT } from 'src/prisma/selects/paroquia.select.js';

export const PRESBITERO_INCLUDE = {
  paroquia: { select: PAROQUIA_SELECT },
} satisfies Prisma.presbiteroInclude;

export type PresbiteroComParoquia = Prisma.presbiteroGetPayload<{
  include: typeof PRESBITERO_INCLUDE;
}>;

@Injectable()
export class PresbiteroRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.presbiteroUncheckedCreateInput) {
    return this.prisma.presbitero.create({
      data,
      include: PRESBITERO_INCLUDE,
    });
  }

  findByIdOrThrow(id: number) {
    return this.prisma.presbitero.findUniqueOrThrow({
      where: { id },
      include: PRESBITERO_INCLUDE,
    });
  }

  update(id: number, data: Prisma.presbiteroUncheckedUpdateInput) {
    return this.prisma.presbitero.update({
      where: { id },
      data,
      include: PRESBITERO_INCLUDE,
    });
  }

  delete(id: number) {
    return this.prisma.presbitero.delete({ where: { id } });
  }

  findByPessoaId(pessoaId: number) {
    return this.prisma.presbitero.findFirst({
      where: { pessoaId },
      include: PRESBITERO_INCLUDE,
    });
  }

  deleteByPessoaId(pessoaId: number) {
    return this.prisma.presbitero.deleteMany({ where: { pessoaId } });
  }

  findManySemPessoa({ take }: { take: number }) {
    return this.prisma.presbitero.findMany({
      where: { pessoaId: null },
      take,
      orderBy: { createdAt: 'desc' },
      include: PRESBITERO_INCLUDE,
    });
  }

  findParoquiaOrThrow(id: number) {
    return this.prisma.paroquia.findUniqueOrThrow({
      where: { id },
      select: PAROQUIA_SELECT,
    });
  }
}