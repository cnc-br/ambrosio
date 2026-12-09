import { describe, expect, it, vi } from 'vitest';
import { DIOCESE_SELECT } from 'src/prisma/selects/diocese.select.js';
import { BISPO_INCLUDE, BispoRepository } from './bispo.repository.js';

describe('BispoRepository', () => {
  it('cria bispo incluindo a diocese', async () => {
    const create = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new BispoRepository({
      bispo: { create },
    } as never);

    await repository.create({ nome: 'Dom Pedro', dioceseId: 1 });

    expect(create).toHaveBeenCalledWith({
      data: { nome: 'Dom Pedro', dioceseId: 1 },
      include: BISPO_INCLUDE,
    });
  });

  it('busca bispo por id incluindo a diocese', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new BispoRepository({
      bispo: { findUniqueOrThrow },
    } as never);

    await repository.findByIdOrThrow(1);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      include: BISPO_INCLUDE,
    });
  });

  it('atualiza bispo incluindo a diocese', async () => {
    const update = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new BispoRepository({
      bispo: { update },
    } as never);

    await repository.update(1, { observacao: 'Nova' });

    expect(update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { observacao: 'Nova' },
      include: BISPO_INCLUDE,
    });
  });

  it('exclui fisicamente o bispo', async () => {
    const deleteFn = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new BispoRepository({
      bispo: { delete: deleteFn },
    } as never);

    await repository.delete(1);

    expect(deleteFn).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('busca bispo pelo pessoaId', async () => {
    const findFirst = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new BispoRepository({
      bispo: { findFirst },
    } as never);

    await repository.findByPessoaId(10);

    expect(findFirst).toHaveBeenCalledWith({
      where: { pessoaId: 10 },
      include: BISPO_INCLUDE,
    });
  });

  it('lista somente bispos sem pessoa, por createdAt desc', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new BispoRepository({
      bispo: { findMany },
    } as never);

    await repository.findManySemPessoa({ take: 20 });

    expect(findMany).toHaveBeenCalledWith({
      where: { pessoaId: null },
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: BISPO_INCLUDE,
    });
  });

  it('busca a diocese informada', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new BispoRepository({
      diocese: { findUniqueOrThrow },
    } as never);

    await repository.findDioceseOrThrow(1);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      select: DIOCESE_SELECT,
    });
  });

  it('remove a projeção de bispo pelo pessoaId', async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const repository = new BispoRepository({
      bispo: { deleteMany },
    } as never);

    await repository.deleteByPessoaId(10);

    expect(deleteMany).toHaveBeenCalledWith({ where: { pessoaId: 10 } });
  });
});