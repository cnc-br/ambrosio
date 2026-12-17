import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParteEtapaEnum } from 'neocatecumenal';
import { PrismaService } from 'src/prisma.service.js';
import { roles } from 'src/prisma/generated-client.js';
import { CACHE_TTL_MS, DashboardService } from './dashboard.service.js';

type PrismaMock = {
  pessoa: { groupBy: ReturnType<typeof vi.fn> };
  paroquia: { count: ReturnType<typeof vi.fn> };
  diocese: { count: ReturnType<typeof vi.fn> };
  comunidade: {
    count: ReturnType<typeof vi.fn>;
    aggregate: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
  };
  equipe: { count: ReturnType<typeof vi.fn> };
  carisma: { count: ReturnType<typeof vi.fn> };
  pessoaCarisma: { count: ReturnType<typeof vi.fn> };
  user: {
    count: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
  };
};

type ComunidadeMockComEtapa = {
  id: number;
  comunidadeEtapas: { etapa: { parteEtapa: ParteEtapaEnum } }[];
};

const comunidadeComEtapa = (
  id: number,
  parteEtapa: ParteEtapaEnum,
): ComunidadeMockComEtapa => ({
  id,
  comunidadeEtapas: [{ etapa: { parteEtapa } }],
});

const criarPrismaMock = (): PrismaMock => ({
  pessoa: { groupBy: vi.fn() },
  paroquia: { count: vi.fn() },
  diocese: { count: vi.fn() },
  comunidade: { count: vi.fn(), aggregate: vi.fn(), findMany: vi.fn() },
  equipe: { count: vi.fn() },
  carisma: { count: vi.fn() },
  pessoaCarisma: { count: vi.fn() },
  user: { count: vi.fn(), groupBy: vi.fn() },
});

describe('DashboardService', () => {
  let service: DashboardService;
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = criarPrismaMock();

    prisma.pessoa.groupBy.mockResolvedValue([
      { ativo: true, _count: 7 },
      { ativo: false, _count: 3 },
    ]);
    prisma.paroquia.count.mockResolvedValue(12);
    prisma.diocese.count.mockResolvedValue(2);
    prisma.comunidade.count.mockResolvedValue(30);
    prisma.comunidade.aggregate.mockResolvedValue({
      _sum: { quantidadeMembros: 1500 },
    });
    prisma.equipe.count.mockResolvedValue(8);
    prisma.carisma.count.mockResolvedValue(4);
    prisma.pessoaCarisma.count.mockResolvedValue(15);
    prisma.user.count.mockResolvedValue(5);
    prisma.user.groupBy.mockResolvedValue([
      { role: roles.ADMIN, _count: 3 },
      { role: roles.SECRETARIA_PAROQUIA, _count: 2 },
    ]);
    prisma.comunidade.findMany.mockResolvedValue([]);

    service = new DashboardService(prisma as unknown as PrismaService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calcula todos os indicadores a partir das contagens do Prisma', async () => {
    const indicadores = await service.getIndicators();

    expect(indicadores).toEqual({
      pessoas: { total: 10, ativas: 7, inativas: 3 },
      paroquias: 12,
      dioceses: 2,
      comunidades: 30,
      membros: 1500,
      equipes: 8,
      carismas: { total: 4, vinculos: 15 },
      usuarios: {
        total: 5,
        porPapel: {
          [roles.ADMIN]: 3,
          [roles.CATEQUISTA_NACIONAL]: 0,
          [roles.CATEQUISTA_GRANDE_REGIAO]: 0,
          [roles.CATEQUISTA_REGIAO]: 0,
          [roles.CATEQUISTA_SETOR]: 0,
          [roles.CATEQUISTA_PAROQUIA]: 0,
          [roles.SECRETARIA_CNC]: 0,
          [roles.SECRETARIA_PAROQUIA]: 2,
          [roles.NAO_IDENTIFICADO]: 0,
        },
      },
      parteEtapa: {
        [ParteEtapaEnum.PRE_CATECUMENATO]: 0,
        [ParteEtapaEnum.CATECUMENATO]: 0,
        [ParteEtapaEnum.ELEICAO]: 0,
      },
    });
  });

  it('consulta pessoas agrupadas por situação e soma o total', async () => {
    await service.getIndicators();

    expect(prisma.pessoa.groupBy).toHaveBeenCalledWith({
      by: ['ativo'],
      _count: true,
    });
  });

  it('retorna membros 0 quando a soma de quantidadeMembros é nula', async () => {
    prisma.comunidade.aggregate.mockResolvedValue({
      _sum: { quantidadeMembros: null },
    });

    const { membros } = await service.getIndicators();

    expect(membros).toBe(0);
  });

  it('inclui todos os papéis com zero quando não há usuários', async () => {
    prisma.user.count.mockResolvedValue(0);
    prisma.user.groupBy.mockResolvedValue([]);

    const { usuarios } = await service.getIndicators();

    expect(usuarios.total).toBe(0);
    expect(Object.keys(usuarios.porPapel)).toEqual(Object.values(roles));
    expect(Object.values(usuarios.porPapel)).toEqual(
      Object.values(roles).map(() => 0),
    );
  });

  it('conta as comunidades por parte da última etapa cadastrada (20/10/4)', async () => {
    const iniciais = Array.from({ length: 20 }, (_, i) =>
      comunidadeComEtapa(i + 1, ParteEtapaEnum.PRE_CATECUMENATO),
    );
    const intermediarias = Array.from({ length: 10 }, (_, i) =>
      comunidadeComEtapa(100 + i, ParteEtapaEnum.CATECUMENATO),
    );
    const finais = Array.from({ length: 4 }, (_, i) =>
      comunidadeComEtapa(200 + i, ParteEtapaEnum.ELEICAO),
    );
    prisma.comunidade.findMany.mockResolvedValue([
      ...iniciais,
      ...intermediarias,
      ...finais,
    ]);

    const indicadores = await service.getIndicators();

    expect(indicadores.parteEtapa).toEqual({
      [ParteEtapaEnum.PRE_CATECUMENATO]: 20,
      [ParteEtapaEnum.CATECUMENATO]: 10,
      [ParteEtapaEnum.ELEICAO]: 4,
    });
  });

  it('busca a última etapa cadastrada por createdAt desc e id desc', async () => {
    prisma.comunidade.findMany.mockResolvedValue([
      comunidadeComEtapa(1, ParteEtapaEnum.ELEICAO),
    ]);

    await service.getIndicators();

    expect(prisma.comunidade.findMany).toHaveBeenCalledWith({
      select: {
        id: true,
        comunidadeEtapas: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: { etapa: { select: { parteEtapa: true } } },
        },
      },
    });
  });

  it('conta a comunidade apenas na parte da última etapa cadastrada', async () => {
    prisma.comunidade.findMany.mockResolvedValue([
      // a relação já chega com take: 1 — a comunidade caminhou até ELEICAO
      comunidadeComEtapa(1, ParteEtapaEnum.ELEICAO),
      comunidadeComEtapa(2, ParteEtapaEnum.PRE_CATECUMENATO),
    ]);

    const { parteEtapa } = await service.getIndicators();

    expect(parteEtapa).toEqual({
      [ParteEtapaEnum.PRE_CATECUMENATO]: 1,
      [ParteEtapaEnum.CATECUMENATO]: 0,
      [ParteEtapaEnum.ELEICAO]: 1,
    });
  });

  it('mantém as três chaves de parteEtapa presentes com zero', async () => {
    prisma.comunidade.findMany.mockResolvedValue([
      comunidadeComEtapa(1, ParteEtapaEnum.CATECUMENATO),
    ]);

    const { parteEtapa } = await service.getIndicators();

    expect(Object.keys(parteEtapa)).toEqual([
      ParteEtapaEnum.PRE_CATECUMENATO,
      ParteEtapaEnum.CATECUMENATO,
      ParteEtapaEnum.ELEICAO,
    ]);
    expect(parteEtapa).toEqual({
      [ParteEtapaEnum.PRE_CATECUMENATO]: 0,
      [ParteEtapaEnum.CATECUMENATO]: 1,
      [ParteEtapaEnum.ELEICAO]: 0,
    });
  });

  it('não conta comunidade sem etapa cadastrada em nenhuma parte', async () => {
    prisma.comunidade.findMany.mockResolvedValue([
      comunidadeComEtapa(1, ParteEtapaEnum.PRE_CATECUMENATO),
      { id: 2, comunidadeEtapas: [] },
      { id: 3, comunidadeEtapas: [] },
    ]);

    const { parteEtapa } = await service.getIndicators();

    expect(parteEtapa).toEqual({
      [ParteEtapaEnum.PRE_CATECUMENATO]: 1,
      [ParteEtapaEnum.CATECUMENATO]: 0,
      [ParteEtapaEnum.ELEICAO]: 0,
    });
  });

  it('retorna parteEtapa zerada quando não há comunidades', async () => {
    prisma.comunidade.findMany.mockResolvedValue([]);

    const { parteEtapa } = await service.getIndicators();

    expect(parteEtapa).toEqual({
      [ParteEtapaEnum.PRE_CATECUMENATO]: 0,
      [ParteEtapaEnum.CATECUMENATO]: 0,
      [ParteEtapaEnum.ELEICAO]: 0,
    });
  });

  it('propaga erro de uma contagem sem devolver payload parcial', async () => {
    const erro = new Error('banco indisponível');
    prisma.diocese.count.mockRejectedValue(erro);

    await expect(service.getIndicators()).rejects.toBe(erro);
  });

  it('retorna zeros em uma base vazia', async () => {
    prisma.pessoa.groupBy.mockResolvedValue([]);
    prisma.paroquia.count.mockResolvedValue(0);
    prisma.diocese.count.mockResolvedValue(0);
    prisma.comunidade.count.mockResolvedValue(0);
    prisma.comunidade.aggregate.mockResolvedValue({
      _sum: { quantidadeMembros: null },
    });
    prisma.equipe.count.mockResolvedValue(0);
    prisma.carisma.count.mockResolvedValue(0);
    prisma.pessoaCarisma.count.mockResolvedValue(0);
    prisma.user.count.mockResolvedValue(0);
    prisma.user.groupBy.mockResolvedValue([]);

    const indicadores = await service.getIndicators();

    expect(indicadores.pessoas).toEqual({ total: 0, ativas: 0, inativas: 0 });
    expect(indicadores.paroquias).toBe(0);
    expect(indicadores.dioceses).toBe(0);
    expect(indicadores.comunidades).toBe(0);
    expect(indicadores.membros).toBe(0);
    expect(indicadores.equipes).toBe(0);
    expect(indicadores.carismas).toEqual({ total: 0, vinculos: 0 });
    expect(indicadores.usuarios.total).toBe(0);
    expect(indicadores.parteEtapa).toEqual({
      [ParteEtapaEnum.PRE_CATECUMENATO]: 0,
      [ParteEtapaEnum.CATECUMENATO]: 0,
      [ParteEtapaEnum.ELEICAO]: 0,
    });
  });

  it('reutiliza o resultado dentro da janela de 60 segundos', async () => {
    vi.useFakeTimers();

    await service.getIndicators();
    await service.getIndicators();

    expect(prisma.paroquia.count).toHaveBeenCalledTimes(1);
    expect(prisma.pessoa.groupBy).toHaveBeenCalledTimes(1);
  });

  it('recalcula após a janela de 60 segundos', async () => {
    vi.useFakeTimers();

    await service.getIndicators();
    vi.advanceTimersByTime(CACHE_TTL_MS + 1);
    await service.getIndicators();

    expect(prisma.paroquia.count).toHaveBeenCalledTimes(2);
    expect(prisma.pessoa.groupBy).toHaveBeenCalledTimes(2);
  });

  it('compartilha o mesmo cálculo entre chamadas concorrentes', async () => {
    let liberarParoquias: (valor: number) => void;
    prisma.paroquia.count.mockReturnValue(
      new Promise<number>((resolve) => {
        liberarParoquias = resolve;
      }),
    );

    const primeira = service.getIndicators();
    const segunda = service.getIndicators();
    liberarParoquias(12);

    const [resultadoPrimeira, resultadoSegunda] = await Promise.all([
      primeira,
      segunda,
    ]);

    expect(prisma.paroquia.count).toHaveBeenCalledTimes(1);
    expect(resultadoPrimeira).toEqual(resultadoSegunda);
  });

  it('limpa o cache quando o cálculo falha e permite nova tentativa', async () => {
    prisma.diocese.count.mockRejectedValueOnce(new Error('banco fora'));

    await expect(service.getIndicators()).rejects.toThrow('banco fora');
    await expect(service.getIndicators()).resolves.toBeDefined();

    expect(prisma.diocese.count).toHaveBeenCalledTimes(2);
  });
});
