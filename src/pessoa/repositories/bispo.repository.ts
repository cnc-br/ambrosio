import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service.js';
import { Prisma } from 'src/prisma/generated-client.js';
import { DIOCESE_SELECT } from 'src/prisma/selects/diocese.select.js';

export const BISPO_INCLUDE = {
  diocese: { select: DIOCESE_SELECT },
} satisfies Prisma.bispoInclude;

export type BispoComDiocese = Prisma.bispoGetPayload<{
  include: typeof BISPO_INCLUDE;
}>;

@Injectable()
export class BispoRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.bispoUncheckedCreateInput) {
    return this.prisma.bispo.create({
      data,
      include: BISPO_INCLUDE,
    });
  }

  findByIdOrThrow(id: number) {
    return this.prisma.bispo.findUniqueOrThrow({
      where: { id },
      include: BISPO_INCLUDE,
    });
  }

  update(id: number, data: Prisma.bispoUncheckedUpdateInput) {
    return this.prisma.bispo.update({
      where: { id },
      data,
      include: BISPO_INCLUDE,
    });
  }

  delete(id: number) {
    return this.prisma.bispo.delete({ where: { id } });
  }

  findByPessoaId(pessoaId: number) {
    return this.prisma.bispo.findFirst({
      where: { pessoaId },
      include: BISPO_INCLUDE,
    });
  }

  deleteByPessoaId(pessoaId: number) {
    return this.prisma.bispo.deleteMany({ where: { pessoaId } });
  }

  findManySemPessoa({ take }: { take: number }) {
    return this.prisma.bispo.findMany({
      where: { pessoaId: null },
      take,
      orderBy: { createdAt: 'desc' },
      include: BISPO_INCLUDE,
    });
  }

  findDioceseOrThrow(id: number) {
    return this.prisma.diocese.findUniqueOrThrow({
      where: { id },
      select: DIOCESE_SELECT,
    });
  }
}