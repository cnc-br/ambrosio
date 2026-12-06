import { describe, expect, it, vi } from 'vitest';
import { DIOCESE_SELECT } from 'src/prisma/selects/diocese.select.js';
import { PAROQUIA_SELECT } from 'src/prisma/selects/paroquia.select.js';
import {
  PESSOA_VISITANTE_INCLUDE,
  PessoaVisitanteRepository,
} from './pessoa-visitante.repository.js';

describe('PessoaVisitanteRepository', () => {
  it('lista somente visitantes ativos, por createdAt desc, com localização', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new PessoaVisitanteRepository({
      pessoaVisitante: { findMany },
    } as never);

    await repository.findManyAtivos({ take: 20 });

    expect(findMany).toHaveBeenCalledWith({
      where: { ativo: true },
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: PESSOA_VISITANTE_INCLUDE,
    });
  });

  it('busca a diocese informada', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PessoaVisitanteRepository({
      diocese: { findUniqueOrThrow },
    } as never);

    await repository.findDioceseOrThrow(1);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      select: DIOCESE_SELECT,
    });
  });

  it('busca a paróquia informada', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 1 });
    const repository = new PessoaVisitanteRepository({
      paroquia: { findUniqueOrThrow },
    } as never);

    await repository.findParoquiaOrThrow(1);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      select: PAROQUIA_SELECT,
    });
  });
});
