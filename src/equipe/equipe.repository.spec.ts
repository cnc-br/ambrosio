import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from 'src/prisma.service.js';
import { EquipeRepository, EQUIPE_DETALHE_INCLUDE } from './equipe.repository.js';

type PrismaMock = {
  equipe: {
    findMany: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    findUniqueOrThrow: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  equipePessoa: {
    upsert: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
  equipeParoquia: {
    findMany: ReturnType<typeof vi.fn>;
    createMany: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
  };
  paroquia: {
    findFirst: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
  };
  comunidadePessoa: {
    findFirst: ReturnType<typeof vi.fn>;
  };
  comunidade: {
    count: ReturnType<typeof vi.fn>;
  };
  $transaction: ReturnType<typeof vi.fn>;
};

describe('EquipeRepository', () => {
  let repository: EquipeRepository;
  let prismaMock: PrismaMock;

  beforeEach(async () => {
    vi.clearAllMocks();

    prismaMock = {
      equipe: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      equipePessoa: {
        upsert: vi.fn(),
        deleteMany: vi.fn(),
      },
      equipeParoquia: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
        deleteMany: vi.fn(),
      },
      paroquia: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
      },
      comunidadePessoa: {
        findFirst: vi.fn(),
      },
      comunidade: {
        count: vi.fn(),
      },
      $transaction: vi.fn(),
    };

    prismaMock.$transaction.mockImplementation(
      (callback: (tx: PrismaMock) => unknown) => callback(prismaMock),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EquipeRepository,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    repository = module.get<EquipeRepository>(EquipeRepository);
  });

  it('deve listar equipes com o include de detalhe', async () => {
    prismaMock.equipe.findMany.mockResolvedValue([]);

    await repository.findManyParaListagem();

    expect(prismaMock.equipe.findMany).toHaveBeenCalledWith({
      include: EQUIPE_DETALHE_INCLUDE,
    });
  });

  it('deve filtrar a listagem pela paróquia atendida', async () => {
    prismaMock.equipe.findMany.mockResolvedValue([]);

    await repository.findManyParaListagem({ paroquiaId: 10 });

    expect(prismaMock.equipe.findMany).toHaveBeenCalledWith({
      where: { equipeParoquias: { some: { paroquiaId: 10 } } },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  });

  it('deve filtrar a listagem pelo tipo de equipe', async () => {
    prismaMock.equipe.findMany.mockResolvedValue([]);

    await repository.findManyParaListagem({ tipoEquipeId: 3 });

    expect(prismaMock.equipe.findMany).toHaveBeenCalledWith({
      where: { tipoEquipeId: 3 },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  });

  it('deve combinar os filtros de paróquia e tipo de equipe', async () => {
    prismaMock.equipe.findMany.mockResolvedValue([]);

    await repository.findManyParaListagem({ paroquiaId: 10, tipoEquipeId: 3 });

    expect(prismaMock.equipe.findMany).toHaveBeenCalledWith({
      where: {
        equipeParoquias: { some: { paroquiaId: 10 } },
        tipoEquipeId: 3,
      },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  });

  it('deve buscar o detalhe por id com o include de detalhe', async () => {
    prismaMock.equipe.findUnique.mockResolvedValue({ id: 1 });

    await repository.findDetalhadoPorId(1);

    expect(prismaMock.equipe.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  });

  it('deve delegar create ao Prisma com os dados informados', async () => {
    prismaMock.equipe.create.mockResolvedValue({ id: 1 });

    await repository.create({
      descricao: 'Equipe',
      tipoEquipeId: 1,
      cadastradoPorId: 'usuario',
      atualizadoPorId: 'usuario',
    });

    expect(prismaMock.equipe.create).toHaveBeenCalledWith({
      data: {
        descricao: 'Equipe',
        tipoEquipeId: 1,
        cadastradoPorId: 'usuario',
        atualizadoPorId: 'usuario',
      },
    });
  });

  it('deve delegar update ao Prisma com where id e data', async () => {
    prismaMock.equipe.update.mockResolvedValue({ id: 1 });

    await repository.update(1, { descricao: 'Equipe editada' });

    expect(prismaMock.equipe.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { descricao: 'Equipe editada' },
    });
  });

  it('deve delegar deletePorId ao Prisma', async () => {
    prismaMock.equipe.delete.mockResolvedValue({ id: 1 });

    await repository.deletePorId(1);

    expect(prismaMock.equipe.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('deve criar a equipe e sincronizar pessoas e paróquias na mesma transação', async () => {
    prismaMock.equipe.create.mockResolvedValue({
      id: 1,
      descricao: 'Equipe',
    });
    prismaMock.equipe.findUniqueOrThrow.mockResolvedValue({ id: 1 });
    prismaMock.equipePessoa.upsert.mockResolvedValue({ id: 1 });
    prismaMock.equipeParoquia.findMany.mockResolvedValue([]);
    prismaMock.equipeParoquia.createMany.mockResolvedValue({ count: 2 });

    await repository.criarComVinculos(
      {
        descricao: 'Equipe',
        numeroEquipeNaComunidade: 2,
        responsavelId: 2,
        tipoEquipeId: 1,
        pessoas: [{ id: 2 }],
        paroquias: [10, 11],
      },
      'usuario-autor',
    );

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.equipe.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        descricao: 'Equipe',
        numeroEquipeNaComunidade: 2,
        responsavelId: 2,
        tipoEquipeId: 1,
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
      }),
    });
    expect(prismaMock.equipePessoa.upsert).toHaveBeenCalledWith({
      where: { equipeId_pessoaId: { equipeId: 1, pessoaId: 2 } },
      update: expect.objectContaining({ atualizadoPorId: 'usuario-autor' }),
      create: expect.objectContaining({
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
      }),
    });
    expect(
      prismaMock.equipePessoa.upsert.mock.calls[0][0].create.observacao,
    ).toBe('Equipe/Pessoa de: Equipe');
    expect(prismaMock.equipeParoquia.createMany).toHaveBeenCalledWith({
      data: [
        {
          equipeId: 1,
          paroquiaId: 10,
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        },
        {
          equipeId: 1,
          paroquiaId: 11,
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        },
      ],
    });
    expect(prismaMock.equipe.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 1 },
      include: EQUIPE_DETALHE_INCLUDE,
    });
  });

  it('deve substituir apenas as paróquias diferentes no update', async () => {
    prismaMock.equipe.update.mockResolvedValue({
      id: 1,
      descricao: 'Equipe editada',
    });
    prismaMock.equipe.findUniqueOrThrow.mockResolvedValue({ id: 1 });
    prismaMock.equipePessoa.upsert.mockResolvedValue({ id: 1 });
    prismaMock.equipeParoquia.findMany.mockResolvedValue([
      { paroquiaId: 10 },
      { paroquiaId: 11 },
    ]);

    await repository.atualizarComVinculos(
      1,
      {
        descricao: 'Equipe editada',
        numeroEquipeNaComunidade: 3,
        responsavelId: 4,
        tipoEquipeId: 1,
        pessoas: [{ id: 2 }],
        paroquias: [11, 12],
      },
      'usuario-editor',
    );

    expect(prismaMock.equipe.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: expect.objectContaining({
        descricao: 'Equipe editada',
        numeroEquipeNaComunidade: 3,
        responsavelId: 4,
        atualizadoPorId: 'usuario-editor',
      }),
    });
    expect(
      prismaMock.equipePessoa.upsert.mock.calls[0][0].create.observacao,
    ).toBe('Equipe/Pessoa de: Equipe editada');
    expect(prismaMock.equipeParoquia.deleteMany).toHaveBeenCalledWith({
      where: { equipeId: 1, paroquiaId: { in: [10] } },
    });
    expect(prismaMock.equipeParoquia.createMany).toHaveBeenCalledWith({
      data: [
        {
          equipeId: 1,
          paroquiaId: 12,
          cadastradoPorId: 'usuario-editor',
          atualizadoPorId: 'usuario-editor',
        },
      ],
    });
  });

  it('não deve escrever paróquias quando o conjunto não mudou', async () => {
    prismaMock.equipe.update.mockResolvedValue({
      id: 1,
      descricao: 'Equipe',
    });
    prismaMock.equipe.findUniqueOrThrow.mockResolvedValue({ id: 1 });
    prismaMock.equipeParoquia.findMany.mockResolvedValue([
      { paroquiaId: 10 },
    ]);

    await repository.atualizarComVinculos(
      1,
      {
        descricao: 'Equipe',
        numeroEquipeNaComunidade: 1,
        responsavelId: 2,
        pessoas: [],
        paroquias: [10],
      },
      'usuario-editor',
    );

    expect(prismaMock.equipeParoquia.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.equipeParoquia.createMany).not.toHaveBeenCalled();
  });

  it('deve remover vínculos e equipe na mesma transação', async () => {
    prismaMock.equipePessoa.deleteMany.mockResolvedValue({ count: 1 });
    prismaMock.equipeParoquia.deleteMany.mockResolvedValue({ count: 1 });
    prismaMock.equipe.delete.mockResolvedValue({ id: 1 });

    await repository.removeComVinculos(1);

    expect(prismaMock.equipePessoa.deleteMany).toHaveBeenCalledWith({
      where: { equipeId: 1 },
    });
    expect(prismaMock.equipeParoquia.deleteMany).toHaveBeenCalledWith({
      where: { equipeId: 1 },
    });
    expect(prismaMock.equipe.delete).toHaveBeenCalledWith({
      where: { id: 1 },
    });
  });

  it('deve buscar a equipe com os ids das paróquias atuais', async () => {
    prismaMock.equipe.findUnique.mockResolvedValue({
      id: 1,
      equipeParoquias: [{ paroquiaId: 10 }],
    });

    await repository.findEquipeComParoquias(1);

    expect(prismaMock.equipe.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: {
        id: true,
        numeroEquipeNaComunidade: true,
        equipeParoquias: { select: { paroquiaId: true } },
      },
    });
  });

  it('deve buscar paróquia combinando id e escopo', async () => {
    const escopo = { setor: { is: { regiaoId: 1 } } };
    prismaMock.paroquia.findFirst.mockResolvedValue({ id: 10 });

    await repository.findParoquiaNoEscopo(10, escopo);

    expect(prismaMock.paroquia.findFirst).toHaveBeenCalledWith({
      where: { AND: [{ id: 10 }, escopo] },
      select: { id: true },
    });
  });

  it('deve buscar a comunidade ativa da pessoa com paróquia e vínculo mais recente', async () => {
    const comunidadeAtiva = {
      comunidade: {
        numeroDaComunidade: 4,
        paroquia: { id: 10, descricao: 'Paróquia São José' },
      },
    };
    prismaMock.comunidadePessoa.findFirst.mockResolvedValue(comunidadeAtiva);

    const result = await repository.findComunidadeAtivaDaPessoa(2);

    expect(prismaMock.comunidadePessoa.findFirst).toHaveBeenCalledWith({
      where: { pessoaId: 2, dataSaida: null },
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
    expect(result).toEqual(comunidadeAtiva);
  });

  it('deve retornar null quando a pessoa não tem comunidade ativa', async () => {
    prismaMock.comunidadePessoa.findFirst.mockResolvedValue(null);

    const result = await repository.findComunidadeAtivaDaPessoa(2);

    expect(result).toBeNull();
  });

  it('deve buscar a paróquia por id', async () => {
    prismaMock.paroquia.findUnique.mockResolvedValue({ id: 10 });

    await repository.findParoquiaPorId(10);

    expect(prismaMock.paroquia.findUnique).toHaveBeenCalledWith({
      where: { id: 10 },
      select: { id: true },
    });
  });

  it('conta comunidades vinculadas à equipe como equipe atual', async () => {
    prismaMock.comunidade.count.mockResolvedValue(2);

    const result = await repository.contarComunidadesVinculadas(7);

    expect(prismaMock.comunidade.count).toHaveBeenCalledWith({
      where: { equipeId: 7 },
    });
    expect(result).toBe(2);
  });
});
