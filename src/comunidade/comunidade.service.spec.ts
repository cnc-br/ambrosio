import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRoleEnum } from 'neocatecumenal';
import { PrismaService } from 'src/prisma.service.js';
import { ParoquiaService } from 'src/paroquia/paroquia.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { DioceseService } from 'src/diocese/diocese.service.js';
import { EnderecoService } from 'src/endereco/endereco.service.js';
import { CidadeService } from 'src/configuracoes/cidade/cidade.service.js';
import { PaisService } from 'src/configuracoes/pais/pais.service.js';
import { SetorService } from 'src/mapa/setor/setor.service.js';
import { RegiaoService } from 'src/mapa/regiao/regiao.service.js';
import { MacroRegiaoService } from 'src/mapa/macro-regiao/macro-regiao.service.js';
import { JwtService } from '@nestjs/jwt';
import { TipoDioceseService } from 'src/configuracoes/tipo-diocese/tipo-diocese.service.js';
import { EstadoService } from 'src/configuracoes/estado/estado.service.js';
import { HttpModule } from '@nestjs/axios';
import { EtapaComunidadeService } from './etapa/etapa-comunidade.service.js';
import { HistoricoService } from './historico/historico.service.js';
import { ComunidadeService } from './comunidade.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { MotivoMovimentacao } from './dto/mover-pessoa.dto.js';

describe('ComunidadeService', () => {
  let service: ComunidadeService;
  let prismaService: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ComunidadeService,
        PrismaService,
        ParoquiaService,
        CaslAbilityService,
        DioceseService,
        EnderecoService,
        CidadeService,
        PaisService,
        EtapaComunidadeService,
        EstadoService,
        SetorService,
        RegiaoService,
        MacroRegiaoService,
        JwtService,
        TipoDioceseService,
        HistoricoService,
        {
          provide: SaoPedroPessoaService,
          useValue: { findExternalPessoaByUuid: vi.fn() },
        },
      ],
      imports: [HttpModule],
    }).compile();

    service = await module.resolve<ComunidadeService>(ComunidadeService);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(prismaService).toBeDefined();
  });

  it('inclui o filtro de escopo de paróquia no where de findAll', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const prismaMock = {
      comunidade: { findMany },
    } as unknown as PrismaService;

    const caslAbilityService = new CaslAbilityService();
    caslAbilityService.createForUser({
      id: 'usuario-secretaria',
      role: UserRoleEnum.SECRETARIA_PAROQUIA,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    const scopedService = new ComunidadeService(
      prismaMock,
      {} as HistoricoService,
      caslAbilityService,
      {
        findExternalPessoaByUuid: vi.fn(),
      } as unknown as SaoPedroPessoaService,
    );

    await scopedService.findAll(1);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                {
                  paroquia: {
                    is: {
                      usuarioParoquias: {
                        some: { userId: 'usuario-secretaria' },
                      },
                    },
                  },
                },
              ],
            },
            { paroquiaId: 1 },
          ],
        },
      }),
    );
  });

  it('adiciona pessoa já dentro do escopo', async () => {
    const comunidade = { id: 1 };
    const pessoa = { id: 2 };
    const findFirstComunidade = vi.fn().mockResolvedValue(comunidade);
    const findFirstPessoa = vi.fn().mockResolvedValue(pessoa);
    const upsert = vi.fn().mockResolvedValue({ comunidadeId: 1, pessoaId: 2 });
    const prismaMock = {
      comunidade: { findFirst: findFirstComunidade },
      pessoa: { findFirst: findFirstPessoa },
      comunidadePessoa: { upsert },
    } as unknown as PrismaService;

    const caslAbilityService = new CaslAbilityService();
    caslAbilityService.createForUser({
      id: 'usuario-secretaria',
      role: UserRoleEnum.SECRETARIA_PAROQUIA,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    const scopedService = new ComunidadeService(
      prismaMock,
      {} as HistoricoService,
      caslAbilityService,
      { findExternalPessoaByUuid: vi.fn() } as unknown as SaoPedroPessoaService,
    );

    await scopedService.adicionarPessoa(1, 2);

    expect(findFirstComunidade).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ id: 1 }, expect.anything()],
        },
      }),
    );
    expect(findFirstPessoa).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [{ id: 2 }, expect.anything()],
        },
      }),
    );
    expect(upsert).toHaveBeenCalledWith({
      where: {
        comunidadeId_pessoaId: { comunidadeId: 1, pessoaId: 2 },
      },
      create: {
        comunidadeId: 1,
        pessoaId: 2,
        dataEntrada: expect.any(Date),
        cadastradoPorId: null,
        atualizadoPorId: null,
      },
      update: {
        dataSaida: null,
      },
    });
  });

  it('rejeita adicionar pessoa fora do escopo', async () => {
    const findFirstComunidade = vi.fn().mockResolvedValue({ id: 1 });
    const findFirstPessoa = vi.fn().mockResolvedValue(null);
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: 2 });
    const upsert = vi.fn();
    const prismaMock = {
      comunidade: { findFirst: findFirstComunidade },
      pessoa: { findFirst: findFirstPessoa, findUniqueOrThrow },
      comunidadePessoa: { upsert },
    } as unknown as PrismaService;

    const caslAbilityService = new CaslAbilityService();
    caslAbilityService.createForUser({
      id: 'usuario-secretaria',
      role: UserRoleEnum.SECRETARIA_PAROQUIA,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    const scopedService = new ComunidadeService(
      prismaMock,
      {} as HistoricoService,
      caslAbilityService,
      { findExternalPessoaByUuid: vi.fn() } as unknown as SaoPedroPessoaService,
    );

    await expect(scopedService.adicionarPessoa(1, 2)).rejects.toThrow(
      ForbiddenException,
    );
    expect(upsert).not.toHaveBeenCalled();
  });

  it('resolve nomes externos e serializa carismas no findOne', async () => {
    const comunidadeMock = {
      id: 1,
      numeroDaComunidade: 1,
      quantidadeMembros: 10,
      observacao: null,
      comunidadeEtapas: [],
      paroquia: {
        id: 1,
        descricao: 'Paróquia',
        diocese: {
          id: 1,
          descricao: 'Diocese',
          tipoDioceseId: 1,
          tipoDiocese: { id: 1, descricao: 'Arquidiocese' },
        },
      },
      comunidadePessoas: [
        {
          pessoa: {
            id: 2,
            externalId: 'uuid-joao',
            pessoaCarismas: [
              {
                carisma: {
                  id: 1,
                  descricao: 'Responsável',
                  tipo: 'VINCULADO',
                  casalAndaJunto: true,
                },
              },
            ],
            casamentosComoMarido: [],
            casamentosComoMulher: [],
          },
        },
      ],
    };

    const findFirstOrThrow = vi.fn().mockResolvedValue(comunidadeMock);
    const prismaMock = {
      comunidade: { findFirstOrThrow },
    } as unknown as PrismaService;

    const caslAbilityService = new CaslAbilityService();
    caslAbilityService.createForUser({
      id: 'usuario-admin',
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    const saoPedroMock = {
      findExternalPessoaByUuid: vi.fn().mockResolvedValue({
        id: 2,
        externalId: 'uuid-joao',
        nome: 'João',
      }),
    } as unknown as SaoPedroPessoaService;

    const scopedService = new ComunidadeService(
      prismaMock,
      {} as HistoricoService,
      caslAbilityService,
      saoPedroMock,
    );

    const result = await scopedService.findOne(1);

    expect(findFirstOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          comunidadePessoas: expect.any(Object),
        }),
      }),
    );
    expect(saoPedroMock.findExternalPessoaByUuid).toHaveBeenCalledWith(
      'uuid-joao',
    );
    expect(result.carismas).toHaveLength(1);
    expect(result.carismas[0]).toMatchObject({
      id: 1,
      descricao: 'Responsável',
      tipo: 'VINCULADO',
    });
    expect(result.carismas[0].pessoas[0]).toMatchObject({
      id: 2,
      externalId: 'uuid-joao',
      nome: 'João',
    });
  });

  it('continue serializando quando a resolução externa de nome falha', async () => {
    const comunidadeMock = {
      id: 1,
      numeroDaComunidade: 1,
      quantidadeMembros: 10,
      observacao: null,
      comunidadeEtapas: [],
      paroquia: {
        id: 1,
        descricao: 'Paróquia',
        diocese: {
          id: 1,
          descricao: 'Diocese',
          tipoDioceseId: 1,
          tipoDiocese: { id: 1, descricao: 'Arquidiocese' },
        },
      },
      comunidadePessoas: [
        {
          pessoa: {
            id: 2,
            externalId: 'uuid-joao',
            pessoaCarismas: [
              {
                carisma: {
                  id: 1,
                  descricao: 'Responsável',
                  tipo: 'VINCULADO',
                  casalAndaJunto: true,
                },
              },
            ],
            casamentosComoMarido: [],
            casamentosComoMulher: [],
          },
        },
      ],
    };

    const findFirstOrThrow = vi.fn().mockResolvedValue(comunidadeMock);
    const prismaMock = {
      comunidade: { findFirstOrThrow },
    } as unknown as PrismaService;

    const caslAbilityService = new CaslAbilityService();
    caslAbilityService.createForUser({
      id: 'usuario-admin',
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    const saoPedroMock = {
      findExternalPessoaByUuid: vi.fn().mockRejectedValue(new Error('API off')),
    } as unknown as SaoPedroPessoaService;

    const scopedService = new ComunidadeService(
      prismaMock,
      {} as HistoricoService,
      caslAbilityService,
      saoPedroMock,
    );

    const result = await scopedService.findOne(1);

    expect(result.carismas).toHaveLength(1);
    // nome fica vazio quando a resolução externa falha, mas a serialização não quebra
    expect(result.carismas[0].pessoas[0].nome).toBe('');
  });

  describe('auditoria de usuário', () => {
    const criarCaslService = () => {
      const caslAbilityService = new CaslAbilityService();
      caslAbilityService.createForUser({
        id: 'usuario-autor',
        role: UserRoleEnum.SECRETARIA_PAROQUIA,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
      return caslAbilityService;
    };

    it('create grava a autoria na comunidade e no histórico', async () => {
      const comunidadeCriada = {
        id: 1,
        numeroDaComunidade: 10,
        quantidadeMembros: 5,
      };
      const paroquiaFindFirst = vi.fn().mockResolvedValue({ id: 1 });
      const comunidadeCreate = vi.fn().mockResolvedValue(comunidadeCriada);
      const historicoCreate = vi.fn().mockResolvedValue({ id: 1 });
      const prismaMock = {
        paroquia: { findFirst: paroquiaFindFirst },
        comunidade: {
          create: comunidadeCreate,
          findFirst: vi.fn().mockResolvedValue(comunidadeCriada),
        },
      } as unknown as PrismaService;

      const scopedService = new ComunidadeService(
        prismaMock,
        { create: historicoCreate } as unknown as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );
      vi.spyOn(scopedService, 'findOne').mockResolvedValue(
        comunidadeCriada as never,
      );

      await scopedService.create(
        {
          numeroDaComunidade: 10,
          quantidadeMembros: 5,
          paroquiaId: 1,
        } as never,
        'usuario-autor',
      );

      expect(comunidadeCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        }),
      });
      expect(historicoCreate).toHaveBeenCalledWith(
        expect.any(Object),
        'usuario-autor',
      );
    });

    it('update grava atualizadoPorId e repassa o usuário ao histórico', async () => {
      const comunidadeFindFirst = vi.fn().mockResolvedValue({ id: 1 });
      const comunidadeUpdate = vi.fn().mockResolvedValue({ id: 1 });
      const historicoCreate = vi.fn().mockResolvedValue({ id: 1 });
      const prismaMock = {
        comunidade: {
          findFirst: comunidadeFindFirst,
          update: comunidadeUpdate,
        },
      } as unknown as PrismaService;

      const scopedService = new ComunidadeService(
        prismaMock,
        { create: historicoCreate } as unknown as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );
      vi.spyOn(scopedService, 'findOne').mockResolvedValue({ id: 1 } as never);

      await scopedService.update(
        1,
        { numeroDaComunidade: 10, quantidadeMembros: 6 } as never,
        'usuario-editor',
      );

      expect(comunidadeUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({ atualizadoPorId: 'usuario-editor' }),
      });
      expect(historicoCreate).toHaveBeenCalledWith(
        expect.any(Object),
        'usuario-editor',
      );
    });

    it('adicionarPessoa grava a autoria no vínculo comunidadePessoa', async () => {
      const upsert = vi.fn().mockResolvedValue({ comunidadeId: 1, pessoaId: 2 });
      const prismaMock = {
        comunidade: { findFirst: vi.fn().mockResolvedValue({ id: 1 }) },
        pessoa: { findFirst: vi.fn().mockResolvedValue({ id: 2 }) },
        comunidadePessoa: { upsert },
      } as unknown as PrismaService;

      const scopedService = new ComunidadeService(
        prismaMock,
        {} as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );

      await scopedService.adicionarPessoa(1, 2, 'usuario-autor');

      expect(upsert).toHaveBeenCalledWith({
        where: {
          comunidadeId_pessoaId: { comunidadeId: 1, pessoaId: 2 },
        },
        create: expect.objectContaining({
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        }),
        update: expect.objectContaining({
          dataSaida: null,
          atualizadoPorId: 'usuario-autor',
        }),
      });
    });

    it('adicionarPessoa reativa vínculo histórico em vez de duplicar', async () => {
      const upsert = vi.fn().mockResolvedValue({
        comunidadeId: 1,
        pessoaId: 2,
        dataSaida: null,
      });
      const prismaMock = {
        comunidade: { findFirst: vi.fn().mockResolvedValue({ id: 1 }) },
        pessoa: { findFirst: vi.fn().mockResolvedValue({ id: 2 }) },
        comunidadePessoa: { upsert },
      } as unknown as PrismaService;

      const scopedService = new ComunidadeService(
        prismaMock,
        {} as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );

      await scopedService.adicionarPessoa(1, 2);

      expect(upsert).toHaveBeenCalledTimes(1);
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            comunidadeId_pessoaId: { comunidadeId: 1, pessoaId: 2 },
          },
          update: { dataSaida: null },
        }),
      );
    });
  });

  describe('movimentação de pessoa entre comunidades', () => {
    const criarCaslService = () => {
      const caslAbilityService = new CaslAbilityService();
      caslAbilityService.createForUser({
        id: 'usuario-mov',
        role: UserRoleEnum.SECRETARIA_PAROQUIA,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
      return caslAbilityService;
    };

    const criarService = (prismaMock: PrismaService) => {
      const scopedService = new ComunidadeService(
        prismaMock,
        {} as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );
      vi.spyOn(scopedService, 'findOne').mockResolvedValue({ id: 9 } as never);
      return scopedService;
    };

    const montarPrisma = () => {
      const tx = {
        comunidadePessoa: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          upsert: vi.fn().mockResolvedValue({}),
        },
      };
      const transaction = vi.fn(async (cb: (client: typeof tx) => unknown) =>
        cb(tx),
      );
      const comunidadeFindFirst = vi.fn().mockResolvedValue({ id: 9 });
      const pessoaFindFirst = vi.fn().mockResolvedValue({ id: 2 });
      const pessoaCasalFindFirst = vi.fn().mockResolvedValue(null);
      const comunidadePessoaFindFirst = vi.fn().mockResolvedValue(null);
      const prismaMock = {
        comunidade: {
          findFirst: comunidadeFindFirst,
          findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 9 }),
        },
        pessoa: {
          findFirst: pessoaFindFirst,
          findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 2 }),
        },
        pessoaCasal: { findFirst: pessoaCasalFindFirst },
        comunidadePessoa: { findFirst: comunidadePessoaFindFirst },
        $transaction: transaction,
      } as unknown as PrismaService;
      return {
        prismaMock,
        tx,
        transaction,
        comunidadeFindFirst,
        pessoaFindFirst,
        pessoaCasalFindFirst,
        comunidadePessoaFindFirst,
      };
    };

    it('TRANSFERENCIA encerra a origem com dataSaida e cria/reativa o destino', async () => {
      const { prismaMock, tx } = montarPrisma();
      const serviceMov = criarService(prismaMock);

      await serviceMov.moverPessoa(
        9,
        2,
        MotivoMovimentacao.TRANSFERENCIA,
        'usuario-mov',
      );

      expect(tx.comunidadePessoa.updateMany).toHaveBeenCalledWith({
        where: { pessoaId: 2, dataSaida: null, comunidadeId: { not: 9 } },
        data: { dataSaida: expect.any(Date), atualizadoPorId: 'usuario-mov' },
      });
      expect(tx.comunidadePessoa.deleteMany).not.toHaveBeenCalled();
      expect(tx.comunidadePessoa.upsert).toHaveBeenCalledWith({
        where: { comunidadeId_pessoaId: { comunidadeId: 9, pessoaId: 2 } },
        create: {
          comunidadeId: 9,
          pessoaId: 2,
          dataEntrada: expect.any(Date),
          cadastradoPorId: 'usuario-mov',
          atualizadoPorId: 'usuario-mov',
        },
        update: { dataSaida: null, atualizadoPorId: 'usuario-mov' },
      });
    });

    it('CORRECAO_CADASTRO remove o vínculo de origem sem histórico', async () => {
      const { prismaMock, tx } = montarPrisma();
      const serviceMov = criarService(prismaMock);

      await serviceMov.moverPessoa(
        9,
        2,
        MotivoMovimentacao.CORRECAO_CADASTRO,
        'usuario-mov',
      );

      expect(tx.comunidadePessoa.deleteMany).toHaveBeenCalledWith({
        where: { pessoaId: 2, dataSaida: null, comunidadeId: { not: 9 } },
      });
      expect(tx.comunidadePessoa.updateMany).not.toHaveBeenCalled();
      expect(tx.comunidadePessoa.upsert).toHaveBeenCalledTimes(1);
    });

    it('motivo ausente assume TRANSFERENCIA', async () => {
      const { prismaMock, tx } = montarPrisma();
      const serviceMov = criarService(prismaMock);

      await serviceMov.moverPessoa(9, 2, undefined, 'usuario-mov');

      expect(tx.comunidadePessoa.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.comunidadePessoa.deleteMany).not.toHaveBeenCalled();
    });

    it('move o cônjuge vinculado junto', async () => {
      const { prismaMock, tx, pessoaCasalFindFirst, comunidadePessoaFindFirst } =
        montarPrisma();
      pessoaCasalFindFirst.mockResolvedValue({
        pessoaMaridoId: 2,
        pessoaMulherId: 3,
      });
      comunidadePessoaFindFirst.mockResolvedValue({ id: 7 });
      const serviceMov = criarService(prismaMock);

      await serviceMov.moverPessoa(
        9,
        2,
        MotivoMovimentacao.TRANSFERENCIA,
        'usuario-mov',
      );

      expect(tx.comunidadePessoa.updateMany).toHaveBeenCalledTimes(2);
      expect(tx.comunidadePessoa.upsert).toHaveBeenCalledTimes(2);
      expect(tx.comunidadePessoa.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { comunidadeId_pessoaId: { comunidadeId: 9, pessoaId: 3 } },
        }),
      );
    });

    it('não move o cônjuge sem vínculo ativo', async () => {
      const { prismaMock, tx, pessoaCasalFindFirst, comunidadePessoaFindFirst } =
        montarPrisma();
      pessoaCasalFindFirst.mockResolvedValue({
        pessoaMaridoId: 2,
        pessoaMulherId: 3,
      });
      comunidadePessoaFindFirst.mockResolvedValue(null);
      const serviceMov = criarService(prismaMock);

      await serviceMov.moverPessoa(
        9,
        2,
        MotivoMovimentacao.TRANSFERENCIA,
        'usuario-mov',
      );

      expect(tx.comunidadePessoa.upsert).toHaveBeenCalledTimes(1);
      expect(tx.comunidadePessoa.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { comunidadeId_pessoaId: { comunidadeId: 9, pessoaId: 2 } },
        }),
      );
    });

    it('rejeita quando a comunidade de destino está fora do escopo', async () => {
      const { prismaMock, transaction, comunidadeFindFirst } = montarPrisma();
      comunidadeFindFirst.mockResolvedValue(null);
      const serviceMov = criarService(prismaMock);

      await expect(
        serviceMov.moverPessoa(9, 2, MotivoMovimentacao.TRANSFERENCIA),
      ).rejects.toThrow(ForbiddenException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('rejeita quando a pessoa está fora do escopo', async () => {
      const { prismaMock, transaction, pessoaFindFirst } = montarPrisma();
      pessoaFindFirst.mockResolvedValue(null);
      const serviceMov = criarService(prismaMock);

      await expect(
        serviceMov.moverPessoa(9, 2, MotivoMovimentacao.TRANSFERENCIA),
      ).rejects.toThrow(ForbiddenException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('rejeita quando o cônjuge está fora do escopo', async () => {
      const {
        prismaMock,
        transaction,
        pessoaFindFirst,
        pessoaCasalFindFirst,
        comunidadePessoaFindFirst,
      } = montarPrisma();
      pessoaCasalFindFirst.mockResolvedValue({
        pessoaMaridoId: 2,
        pessoaMulherId: 3,
      });
      comunidadePessoaFindFirst.mockResolvedValue({ id: 7 });
      pessoaFindFirst.mockImplementation(
        (args: { where: { AND: [{ id: number }, unknown] } }) =>
          Promise.resolve(args.where.AND[0].id === 2 ? { id: 2 } : null),
      );
      const serviceMov = criarService(prismaMock);

      await expect(
        serviceMov.moverPessoa(9, 2, MotivoMovimentacao.TRANSFERENCIA),
      ).rejects.toThrow(ForbiddenException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('propaga a falha da transação', async () => {
      const tx = {
        comunidadePessoa: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          upsert: vi.fn().mockRejectedValue(new Error('falha no banco')),
        },
      };
      const transaction = vi.fn(async (cb: (client: typeof tx) => unknown) =>
        cb(tx),
      );
      const prismaMock = {
        comunidade: { findFirst: vi.fn().mockResolvedValue({ id: 9 }) },
        pessoa: { findFirst: vi.fn().mockResolvedValue({ id: 2 }) },
        pessoaCasal: { findFirst: vi.fn().mockResolvedValue(null) },
        comunidadePessoa: { findFirst: vi.fn().mockResolvedValue(null) },
        $transaction: transaction,
      } as unknown as PrismaService;
      const serviceMov = criarService(prismaMock);

      await expect(
        serviceMov.moverPessoa(9, 2, MotivoMovimentacao.TRANSFERENCIA),
      ).rejects.toThrow('falha no banco');
      expect(transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('equipe que leva a comunidade', () => {
    const criarCaslService = () => {
      const caslAbilityService = new CaslAbilityService();
      caslAbilityService.createForUser({
        id: 'usuario-equipe',
        role: UserRoleEnum.ADMIN,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
      return caslAbilityService;
    };

    const montarCreate = () => {
      const paroquiaFindFirst = vi.fn().mockResolvedValue({ id: 1 });
      const comunidadeCreate = vi.fn().mockResolvedValue({
        id: 1,
        numeroDaComunidade: 10,
        quantidadeMembros: 5,
      });
      const equipeFindUniqueOrThrow = vi.fn().mockResolvedValue({ id: 7 });
      const historicoCreate = vi.fn().mockResolvedValue({ id: 1 });
      const prismaMock = {
        paroquia: { findFirst: paroquiaFindFirst },
        comunidade: { create: comunidadeCreate },
        equipe: { findUniqueOrThrow: equipeFindUniqueOrThrow },
      } as unknown as PrismaService;
      const scopedService = new ComunidadeService(
        prismaMock,
        { create: historicoCreate } as unknown as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );
      vi.spyOn(scopedService, 'findOne').mockResolvedValue({
        id: 1,
      } as never);
      return {
        scopedService,
        comunidadeCreate,
        equipeFindUniqueOrThrow,
      };
    };

    const montarUpdate = () => {
      const comunidadeFindFirst = vi.fn().mockResolvedValue({ id: 1 });
      const comunidadeUpdate = vi.fn().mockResolvedValue({ id: 1 });
      const equipeFindUniqueOrThrow = vi.fn().mockResolvedValue({ id: 7 });
      const historicoCreate = vi.fn().mockResolvedValue({ id: 1 });
      const prismaMock = {
        comunidade: {
          findFirst: comunidadeFindFirst,
          update: comunidadeUpdate,
        },
        equipe: { findUniqueOrThrow: equipeFindUniqueOrThrow },
      } as unknown as PrismaService;
      const scopedService = new ComunidadeService(
        prismaMock,
        { create: historicoCreate } as unknown as HistoricoService,
        criarCaslService(),
        {
          findExternalPessoaByUuid: vi.fn(),
        } as unknown as SaoPedroPessoaService,
      );
      vi.spyOn(scopedService, 'findOne').mockResolvedValue({
        id: 1,
      } as never);
      return {
        scopedService,
        comunidadeUpdate,
        equipeFindUniqueOrThrow,
        historicoCreate,
      };
    };

    it('create valida a equipe e grava o equipeId informado', async () => {
      const { scopedService, comunidadeCreate, equipeFindUniqueOrThrow } =
        montarCreate();

      await scopedService.create(
        {
          numeroDaComunidade: 10,
          quantidadeMembros: 5,
          paroquiaId: 1,
          equipeId: 7,
        },
        'usuario-equipe',
      );

      expect(equipeFindUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 7 },
      });
      expect(comunidadeCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ equipeId: 7 }),
      });
    });

    it('create sem equipeId grava null e não consulta equipe', async () => {
      const { scopedService, comunidadeCreate, equipeFindUniqueOrThrow } =
        montarCreate();

      await scopedService.create(
        {
          numeroDaComunidade: 10,
          quantidadeMembros: 5,
          paroquiaId: 1,
        },
        'usuario-equipe',
      );

      expect(equipeFindUniqueOrThrow).not.toHaveBeenCalled();
      expect(comunidadeCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ equipeId: null }),
      });
    });

    it('create com equipe inexistente responde 404 sem criar a comunidade', async () => {
      const { scopedService, comunidadeCreate, equipeFindUniqueOrThrow } =
        montarCreate();
      equipeFindUniqueOrThrow.mockRejectedValue(
        new NotFoundException(`O registro de 'Equipe' não foi encontrado.`),
      );

      await expect(
        scopedService.create(
          {
            numeroDaComunidade: 10,
            quantidadeMembros: 5,
            paroquiaId: 1,
            equipeId: 999,
          },
          'usuario-equipe',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(comunidadeCreate).not.toHaveBeenCalled();
    });

    it('update valida a equipe e grava o novo equipeId', async () => {
      const { scopedService, comunidadeUpdate, equipeFindUniqueOrThrow } =
        montarUpdate();

      await scopedService.update(
        1,
        { quantidadeMembros: 6, equipeId: 7 },
        'usuario-equipe',
      );

      expect(equipeFindUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 7 },
      });
      expect(comunidadeUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({ equipeId: 7 }),
      });
    });

    it('update com equipeId null limpa a equipe sem consultar a equipe', async () => {
      const { scopedService, comunidadeUpdate, equipeFindUniqueOrThrow } =
        montarUpdate();

      await scopedService.update(1, { equipeId: null }, 'usuario-equipe');

      expect(equipeFindUniqueOrThrow).not.toHaveBeenCalled();
      expect(comunidadeUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({ equipeId: null }),
      });
    });

    it('update sem equipeId preserva o valor atual', async () => {
      const { scopedService, comunidadeUpdate, equipeFindUniqueOrThrow } =
        montarUpdate();

      await scopedService.update(1, { quantidadeMembros: 6 }, 'usuario-equipe');

      expect(equipeFindUniqueOrThrow).not.toHaveBeenCalled();
      expect(comunidadeUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.not.objectContaining({ equipeId: expect.anything() }),
      });
    });

    it('update com equipe inexistente responde 404 sem alterar a comunidade', async () => {
      const {
        scopedService,
        comunidadeUpdate,
        equipeFindUniqueOrThrow,
        historicoCreate,
      } = montarUpdate();
      equipeFindUniqueOrThrow.mockRejectedValue(
        new NotFoundException(`O registro de 'Equipe' não foi encontrado.`),
      );

      await expect(
        scopedService.update(1, { equipeId: 999 }, 'usuario-equipe'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(historicoCreate).not.toHaveBeenCalled();
      expect(comunidadeUpdate).not.toHaveBeenCalled();
    });
  });
});
