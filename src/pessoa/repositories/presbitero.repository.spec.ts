import { describe, expect, it, vi } from 'vitest';
import { PAROQUIA_SELECT } from 'src/prisma/selects/paroquia.select.js';
import {
  PRESBITERO_INCLUDE,
  PresbiteroRepository,
} from './presbitero.repository.js';

describe('PresbiteroRepository', () => {
  it('cria presbítero incluindo a paróquia', async () => {
    const create = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PresbiteroRepository({
      presbitero: { create },
    } as never);

    await repository.create({ nome: 'Padre João', paroquiaId: 1 });

    expect(create).toHaveBeenCalledWith({
      data: { nome: 'Padre João', paroquiaId: 1 },
      include: PRESBITERO_INCLUDE,
    });
  });

  it('busca presbítero por id incluindo a paróquia', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PresbiteroRepository({
      presbitero: { findUniqueOrThrow },
    } as never);

    await repository.findByIdOrThrow(1);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      include: PRESBITERO_INCLUDE,
    });
  });

  it('atualiza presbítero incluindo a paróquia', async () => {
    const update = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PresbiteroRepository({
      presbitero: { update },
    } as never);

    await repository.update(1, { observacao: 'Nova' });

    expect(update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { observacao: 'Nova' },
      include: PRESBITERO_INCLUDE,
    });
  });

  it('exclui fisicamente o presbítero', async () => {
    const deleteFn = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PresbiteroRepository({
      presbitero: { delete: deleteFn },
    } as never);

    await repository.delete(1);

    expect(deleteFn).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('busca presbítero pelo pessoaId', async () => {
    const findFirst = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PresbiteroRepository({
      presbitero: { findFirst },
    } as never);

    await repository.findByPessoaId(10);

    expect(findFirst).toHaveBeenCalledWith({
      where: { pessoaId: 10 },
      include: PRESBITERO_INCLUDE,
    });
  });

  it('lista somente presbíteros sem pessoa, por createdAt desc', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new PresbiteroRepository({
      presbitero: { findMany },
    } as never);

    await repository.findManySemPessoa({ take: 20 });

    expect(findMany).toHaveBeenCalledWith({
      where: { pessoaId: null },
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: PRESBITERO_INCLUDE,
    });
  });

  it('busca a paróquia informada', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PresbiteroRepository({
      paroquia: { findUniqueOrThrow },
    } as never);

    await repository.findParoquiaOrThrow(1);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      select: PAROQUIA_SELECT,
    });
  });

  it('remove a projeção de presbítero pelo pessoaId', async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const repository = new PresbiteroRepository({
      presbitero: { deleteMany },
    } as never);

    await repository.deleteByPessoaId(10);

    expect(deleteMany).toHaveBeenCalledWith({ where: { pessoaId: 10 } });
  });
});