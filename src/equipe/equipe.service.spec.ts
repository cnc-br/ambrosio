import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { EquipeService } from './equipe.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { TipoEquipeService } from 'src/configuracoes/tipo-equipe/tipo-equipe.service.js';
import { PessoaService } from 'src/pessoa/pessoa.service.js';
import { PessoaRepository } from 'src/pessoa/repositories/pessoa.repository.js';
import { PessoaCasalRepository } from 'src/pessoa/repositories/pessoa-casal.repository.js';
import { BispoRepository } from 'src/pessoa/repositories/bispo.repository.js';
import { PresbiteroRepository } from 'src/pessoa/repositories/presbitero.repository.js';
import { ComunidadeService } from 'src/comunidade/comunidade.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { SituacaoReligiosaService } from 'src/configuracoes/situacao-religiosa/situacao-religiosa.service.js';
import { HttpModule } from '@nestjs/axios';
import { SaoPedroAuthService } from 'src/external/sao-pedro/sao-pedro-auth.service.js';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';
import { UserRoleEnum } from 'neocatecumenal';

describe('EquipeService', () => {
  let service: EquipeService;
  let prismaService: PrismaService;
  let abilityService: CaslAbilityService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EquipeService,
        PrismaService,
        CaslAbilityService,
        TipoEquipeService,
        PessoaService,
        { provide: PessoaRepository, useValue: {} },
        { provide: PessoaCasalRepository, useValue: {} },
        { provide: BispoRepository, useValue: {} },
        { provide: PresbiteroRepository, useValue: {} },
        { provide: ComunidadeService, useValue: {} },
        SaoPedroPessoaService,
        SaoPedroAuthService,
        SaoPedroContatoService,
        SituacaoReligiosaService,
      ],
      imports: [HttpModule],
    }).compile();

    service = await module.resolve<EquipeService>(EquipeService);
    prismaService = module.get<PrismaService>(PrismaService);
    abilityService =
      await module.resolve<CaslAbilityService>(CaslAbilityService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(prismaService).toBeDefined();
    expect(abilityService).toBeDefined();
  });

  describe('auditoria de usuário', () => {
    const criarService = (prismaMock: unknown, pessoaServiceMock: unknown) => {
      const ability = new CaslAbilityService();
      ability.createForUser({
        id: 'usuario-autor',
        role: UserRoleEnum.ADMIN,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
      return new EquipeService(
        prismaMock as never,
        { findOne: vi.fn().mockResolvedValue({ id: 1 }) } as never,
        pessoaServiceMock as never,
        ability,
      );
    };

    it('create grava a autoria na equipe e no vínculo equipePessoa', async () => {
      const equipeCreate = vi
        .fn()
        .mockResolvedValue({ id: 1, descricao: 'Equipe' });
      const upsert = vi.fn().mockResolvedValue({ id: 1 });
      const prismaMock = {
        equipe: {
          create: equipeCreate,
          findUnique: vi.fn().mockResolvedValue({ id: 1 }),
        },
        equipePessoa: { upsert },
      };

      const modulo = criarService(prismaMock, {
        findOne: vi.fn().mockResolvedValue({ id: 2 }),
        validarPessoaDentroDoEscopoDeAtualizacao: vi
          .fn()
          .mockResolvedValue({ id: 2 }),
      });

      await modulo.create(
        {
          descricao: 'Equipe',
          tipoEquipeId: 1,
          pessoas: [{ id: 2 }],
        } as never,
        'usuario-autor',
      );

      expect(equipeCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        }),
      });
      expect(upsert).toHaveBeenCalledWith({
        where: { equipeId_pessoaId: { equipeId: 1, pessoaId: 2 } },
        update: expect.objectContaining({ atualizadoPorId: 'usuario-autor' }),
        create: expect.objectContaining({
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        }),
      });
    });

    it('update grava atualizadoPorId na equipe e no vínculo atualizado', async () => {
      const equipeUpdate = vi.fn().mockResolvedValue({ id: 1 });
      const upsert = vi.fn().mockResolvedValue({ id: 1 });
      const prismaMock = {
        equipe: {
          update: equipeUpdate,
          findUnique: vi.fn().mockResolvedValue({ id: 1 }),
        },
        equipePessoa: { upsert },
      };

      const modulo = criarService(prismaMock, {
        findOne: vi.fn().mockResolvedValue({ id: 2 }),
        validarPessoaDentroDoEscopoDeAtualizacao: vi
          .fn()
          .mockResolvedValue({ id: 2 }),
      });

      await modulo.update(
        1,
        {
          descricao: 'Equipe editada',
          tipoEquipeId: 1,
          pessoas: [{ id: 2 }],
        } as never,
        'usuario-editor',
      );

      expect(equipeUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: expect.objectContaining({ atualizadoPorId: 'usuario-editor' }),
      });
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            atualizadoPorId: 'usuario-editor',
          }),
        }),
      );
    });
  });

  describe('escopo das pessoas na gravação (EQ-003)', () => {
    const criarService = (
      prismaMock: unknown,
      pessoaServiceMock: unknown,
      role: UserRoleEnum,
      userId: string,
    ) => {
      const ability = new CaslAbilityService();
      ability.createForUser({
        id: userId,
        role,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
      return new EquipeService(
        prismaMock as never,
        { findOne: vi.fn().mockResolvedValue({ id: 1 }) } as never,
        pessoaServiceMock as never,
        ability,
      );
    };

    const prismaBase = () => ({
      equipe: {
        create: vi.fn().mockResolvedValue({ id: 1, descricao: 'Equipe' }),
        update: vi.fn().mockResolvedValue({ id: 1 }),
        findUnique: vi.fn().mockResolvedValue({ id: 1 }),
      },
      equipePessoa: { upsert: vi.fn().mockResolvedValue({ id: 1 }) },
    });

    it('SECRETARIA_CNC cria equipe com pessoas do próprio escopo', async () => {
      const prismaMock = prismaBase();
      const modulo = criarService(
        prismaMock,
        {
          findOne: vi.fn().mockResolvedValue({ id: 2 }),
          validarPessoaDentroDoEscopoDeAtualizacao: vi
            .fn()
            .mockResolvedValue({ id: 2 }),
        },
        UserRoleEnum.SECRETARIA_CNC,
        'usuario-cnc',
      );

      await modulo.create(
        {
          descricao: 'Equipe',
          tipoEquipeId: 1,
          pessoas: [{ id: 2 }],
        } as never,
        'usuario-cnc',
      );

      expect(prismaMock.equipe.create).toHaveBeenCalled();
      expect(prismaMock.equipePessoa.upsert).toHaveBeenCalled();
    });

    it('SECRETARIA_CNC recebe 403 antes de gravar quando pessoa está fora do escopo', async () => {
      const prismaMock = prismaBase();
      const validar = vi.fn();
      validar.mockImplementation((id: number) =>
        id === 1
          ? Promise.resolve({ id: 1 })
          : Promise.reject(new ForbiddenException('fora do escopo')),
      );
      const modulo = criarService(
        prismaMock,
        {
          findOne: vi.fn().mockResolvedValue({ id: 1 }),
          validarPessoaDentroDoEscopoDeAtualizacao: validar,
        },
        UserRoleEnum.SECRETARIA_CNC,
        'usuario-cnc',
      );

      await expect(
        modulo.create(
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [{ id: 1 }, { id: 2 }],
          } as never,
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.equipe.create).not.toHaveBeenCalled();
      expect(prismaMock.equipePessoa.upsert).not.toHaveBeenCalled();
    });

    it('pessoa inexistente recebe 404 e não grava vínculos', async () => {
      const prismaMock = prismaBase();
      const modulo = criarService(
        prismaMock,
        {
          findOne: vi.fn().mockResolvedValue({ id: 1 }),
          validarPessoaDentroDoEscopoDeAtualizacao: vi
            .fn()
            .mockRejectedValue(new NotFoundException('não encontrada')),
        },
        UserRoleEnum.SECRETARIA_CNC,
        'usuario-cnc',
      );

      await expect(
        modulo.create(
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [{ id: 9 }],
          } as never,
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prismaMock.equipe.create).not.toHaveBeenCalled();
      expect(prismaMock.equipePessoa.upsert).not.toHaveBeenCalled();
    });

    it('update também valida o escopo antes de gravar', async () => {
      const prismaMock = prismaBase();
      const modulo = criarService(
        prismaMock,
        {
          findOne: vi.fn().mockResolvedValue({ id: 2 }),
          validarPessoaDentroDoEscopoDeAtualizacao: vi
            .fn()
            .mockRejectedValue(new ForbiddenException('fora do escopo')),
        },
        UserRoleEnum.SECRETARIA_CNC,
        'usuario-cnc',
      );

      await expect(
        modulo.update(
          1,
          {
            descricao: 'Equipe editada',
            tipoEquipeId: 1,
            pessoas: [{ id: 2 }],
          } as never,
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaMock.equipe.update).not.toHaveBeenCalled();
      expect(prismaMock.equipePessoa.upsert).not.toHaveBeenCalled();
    });
  });

  describe('remove (EQ-001)', () => {
    const criarService = (
      prismaMock: unknown,
      role: UserRoleEnum,
      userId: string,
    ) => {
      const ability = new CaslAbilityService();
      ability.createForUser({
        id: userId,
        role,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
      return new EquipeService(
        prismaMock as never,
        { findOne: vi.fn().mockResolvedValue({ id: 1 }) } as never,
        {} as never,
        ability,
      );
    };

    it('SECRETARIA_CNC remove equipe e os vínculos equipePessoa', async () => {
      const deleteMany = vi.fn().mockResolvedValue({ count: 2 });
      const deleteEquipe = vi.fn().mockResolvedValue({ id: 1 });
      const modulo = criarService(
        { equipe: { delete: deleteEquipe }, equipePessoa: { deleteMany } },
        UserRoleEnum.SECRETARIA_CNC,
        'usuario-cnc',
      );

      await modulo.remove(1);

      expect(deleteMany).toHaveBeenCalledWith({ where: { equipeId: 1 } });
      expect(deleteEquipe).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('SECRETARIA_PAROQUIA recebe 403 sem escrever', async () => {
      const deleteMany = vi.fn();
      const deleteEquipe = vi.fn();
      const modulo = criarService(
        { equipe: { delete: deleteEquipe }, equipePessoa: { deleteMany } },
        UserRoleEnum.SECRETARIA_PAROQUIA,
        'usuario-secretaria',
      );

      await expect(modulo.remove(1)).rejects.toBeInstanceOf(ForbiddenException);
      expect(deleteMany).not.toHaveBeenCalled();
      expect(deleteEquipe).not.toHaveBeenCalled();
    });

    it('equipe inexistente não é removida', async () => {
      const deleteEquipe = vi
        .fn()
        .mockRejectedValue(new Error('equipe não encontrada'));
      const deleteMany = vi.fn().mockResolvedValue({ count: 0 });
      const modulo = criarService(
        {
          equipe: { delete: deleteEquipe },
          equipePessoa: { deleteMany },
        },
        UserRoleEnum.SECRETARIA_CNC,
        'usuario-cnc',
      );

      await expect(modulo.remove(99)).rejects.toThrow('equipe não encontrada');
    });
  });
});
