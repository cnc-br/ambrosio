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
import { EquipeRepository } from './equipe.repository.js';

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
        { provide: EquipeRepository, useValue: {} },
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

  describe('helpers', () => {
    const equipeComVinculos = {
      id: 1,
      descricao: 'Equipe',
      tipoEquipe: { id: 1, descricao: 'Catequista' },
      observacao: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      equipePessoas: [],
      equipeParoquias: [{ paroquia: { id: 10, descricao: 'Paróquia' } }],
    };

    const repositoryBase = () => ({
      findManyParaListagem: vi.fn().mockResolvedValue([]),
      findDetalhadoPorId: vi.fn().mockResolvedValue(equipeComVinculos),
      findEquipeComParoquias: vi
        .fn()
        .mockResolvedValue({ id: 1, equipeParoquias: [{ paroquiaId: 10 }] }),
      findParoquiaNoEscopo: vi.fn().mockResolvedValue({ id: 10 }),
      findParoquiaPorId: vi.fn().mockResolvedValue({ id: 10 }),
      criarComVinculos: vi.fn().mockResolvedValue(equipeComVinculos),
      atualizarComVinculos: vi.fn().mockResolvedValue(equipeComVinculos),
      removeComVinculos: vi.fn().mockResolvedValue({ id: 1 }),
    });

    const pessoaServiceBase = () => ({
      findOne: vi.fn().mockResolvedValue({ id: 2 }),
      validarPessoaDentroDoEscopoDeAtualizacao: vi
        .fn()
        .mockResolvedValue({ id: 2 }),
    });

    const criarService = ({
      repository = repositoryBase(),
      pessoaService = pessoaServiceBase(),
      role = UserRoleEnum.SECRETARIA_CNC,
      userId = 'usuario-cnc',
    }: {
      repository?: ReturnType<typeof repositoryBase>;
      pessoaService?: ReturnType<typeof pessoaServiceBase>;
      role?: UserRoleEnum;
      userId?: string;
    } = {}) => {
      const ability = new CaslAbilityService();
      ability.createForUser({
        id: userId,
        role,
      } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

      const service = new EquipeService(
        repository as never,
        { findOne: vi.fn().mockResolvedValue({ id: 1 }) } as never,
        pessoaService as never,
        ability,
      );

      return { service, repository, pessoaService };
    };

    it('create valida escopo de paróquias/pessoas e delega a escrita ao repositório', async () => {
      const { service, repository, pessoaService } = criarService();

      const result = await service.create(
        {
          descricao: 'Equipe',
          tipoEquipeId: 1,
          pessoas: [{ id: 2 }],
          paroquias: [10],
        },
        'usuario-autor',
      );

      expect(repository.findParoquiaNoEscopo).toHaveBeenCalled();
      expect(
        pessoaService.validarPessoaDentroDoEscopoDeAtualizacao,
      ).toHaveBeenCalledWith(2);
      expect(repository.criarComVinculos).toHaveBeenCalledWith(
        {
          descricao: 'Equipe',
          tipoEquipeId: 1,
          observacao: undefined,
          pessoas: [{ id: 2 }],
          paroquias: [10],
        },
        'usuario-autor',
      );
      expect(result.paroquias).toEqual([{ id: 10, descricao: 'Paróquia' }]);
    });

    it('create recebe 403 e não grava quando paróquia está fora das regiões', async () => {
      const repository = repositoryBase();
      repository.findParoquiaNoEscopo.mockResolvedValue(null);
      repository.findParoquiaPorId.mockResolvedValue({ id: 99 });
      const { service } = criarService({ repository });

      await expect(
        service.create(
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [],
            paroquias: [99],
          },
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.criarComVinculos).not.toHaveBeenCalled();
    });

    it('create recebe 404 quando a paróquia não existe', async () => {
      const repository = repositoryBase();
      repository.findParoquiaNoEscopo.mockResolvedValue(null);
      repository.findParoquiaPorId.mockResolvedValue(null);
      const { service } = criarService({ repository });

      await expect(
        service.create(
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [],
            paroquias: [999],
          },
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.criarComVinculos).not.toHaveBeenCalled();
    });

    it('create recebe 403 e não grava quando pessoa está fora do escopo (EQ-003)', async () => {
      const repository = repositoryBase();
      const pessoaService = pessoaServiceBase();
      pessoaService.validarPessoaDentroDoEscopoDeAtualizacao.mockRejectedValue(
        new ForbiddenException('fora do escopo'),
      );
      const { service } = criarService({ repository, pessoaService });

      await expect(
        service.create(
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [{ id: 2 }],
            paroquias: [10],
          },
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.criarComVinculos).not.toHaveBeenCalled();
    });

    it('update valida a equipe atual, o payload e delega a escrita', async () => {
      const { service, repository } = criarService();

      await service.update(
        1,
        {
          descricao: 'Equipe editada',
          tipoEquipeId: 1,
          pessoas: [{ id: 2 }],
          paroquias: [10, 11],
        },
        'usuario-editor',
      );

      expect(repository.findEquipeComParoquias).toHaveBeenCalledWith(1);
      expect(repository.atualizarComVinculos).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          descricao: 'Equipe editada',
          pessoas: [{ id: 2 }],
          paroquias: [10, 11],
        }),
        'usuario-editor',
      );
    });

    it('update recebe 403 quando a equipe atual atende paróquias fora das regiões', async () => {
      const repository = repositoryBase();
      repository.findEquipeComParoquias.mockResolvedValue({
        id: 1,
        equipeParoquias: [{ paroquiaId: 99 }],
      });
      repository.findParoquiaNoEscopo.mockResolvedValue(null);
      repository.findParoquiaPorId.mockResolvedValue({ id: 99 });
      const { service } = criarService({ repository });

      await expect(
        service.update(
          1,
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [],
            paroquias: [10],
          },
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.atualizarComVinculos).not.toHaveBeenCalled();
    });

    it('update recebe 404 quando a equipe não existe', async () => {
      const repository = repositoryBase();
      repository.findEquipeComParoquias.mockResolvedValue(null);
      const { service } = criarService({ repository });

      await expect(
        service.update(
          99,
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [],
            paroquias: [10],
          },
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.atualizarComVinculos).not.toHaveBeenCalled();
    });

    it('update permite regularizar equipe legada sem paróquias', async () => {
      const repository = repositoryBase();
      repository.findEquipeComParoquias.mockResolvedValue({
        id: 1,
        equipeParoquias: [],
      });
      const { service } = criarService({ repository });

      await service.update(
        1,
        {
          descricao: 'Equipe',
          tipoEquipeId: 1,
          pessoas: [],
          paroquias: [10],
        },
        'usuario-cnc',
      );

      expect(repository.atualizarComVinculos).toHaveBeenCalled();
    });

    it('update recebe 403 quando o payload traz paróquia fora das regiões', async () => {
      const repository = repositoryBase();
      repository.findParoquiaNoEscopo
        .mockResolvedValueOnce({ id: 10 })
        .mockResolvedValueOnce(null);
      repository.findParoquiaPorId.mockResolvedValue({ id: 99 });
      const { service } = criarService({ repository });

      await expect(
        service.update(
          1,
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [],
            paroquias: [10, 99],
          },
          'usuario-cnc',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.atualizarComVinculos).not.toHaveBeenCalled();
    });

    it('remove valida o escopo da equipe e delega a remoção', async () => {
      const { service, repository } = criarService();

      await service.remove(1);

      expect(repository.findEquipeComParoquias).toHaveBeenCalledWith(1);
      expect(repository.removeComVinculos).toHaveBeenCalledWith(1);
    });

    it('remove recebe 403 quando a equipe atende paróquias fora das regiões', async () => {
      const repository = repositoryBase();
      repository.findEquipeComParoquias.mockResolvedValue({
        id: 1,
        equipeParoquias: [{ paroquiaId: 99 }],
      });
      repository.findParoquiaNoEscopo.mockResolvedValue(null);
      repository.findParoquiaPorId.mockResolvedValue({ id: 99 });
      const { service } = criarService({ repository });

      await expect(service.remove(1)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(repository.removeComVinculos).not.toHaveBeenCalled();
    });

    it('remove recebe 404 quando a equipe não existe', async () => {
      const repository = repositoryBase();
      repository.findEquipeComParoquias.mockResolvedValue(null);
      const { service } = criarService({ repository });

      await expect(service.remove(99)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.removeComVinculos).not.toHaveBeenCalled();
    });

    it('SECRETARIA_PAROQUIA recebe 403 antes de validar ou gravar', async () => {
      const { service, repository, pessoaService } = criarService({
        role: UserRoleEnum.SECRETARIA_PAROQUIA,
        userId: 'usuario-secretaria',
      });

      await expect(
        service.create(
          {
            descricao: 'Equipe',
            tipoEquipeId: 1,
            pessoas: [{ id: 2 }],
            paroquias: [10],
          },
          'usuario-secretaria',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(repository.findParoquiaNoEscopo).not.toHaveBeenCalled();
      expect(
        pessoaService.validarPessoaDentroDoEscopoDeAtualizacao,
      ).not.toHaveBeenCalled();
      expect(repository.criarComVinculos).not.toHaveBeenCalled();
    });

    it('findAll serializa as equipes e suas paróquias', async () => {
      const { service, repository } = criarService();
      repository.findManyParaListagem.mockResolvedValue([equipeComVinculos]);

      const result = await service.findAll();

      expect(result).toHaveLength(1);
      expect(result[0].paroquias).toEqual([
        { id: 10, descricao: 'Paróquia' },
      ]);
    });

    it('findOne recebe 404 quando a equipe não existe', async () => {
      const repository = repositoryBase();
      repository.findDetalhadoPorId.mockResolvedValue(null);
      const { service } = criarService({ repository });

      await expect(service.findOne(99)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
