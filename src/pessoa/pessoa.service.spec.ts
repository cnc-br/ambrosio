import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRoleEnum } from 'neocatecumenal';
import { Prisma } from 'src/prisma/generated-client.js';
import { PessoaService } from './pessoa.service.js';
import { PessoaRepository } from './repositories/pessoa.repository.js';
import { PessoaCasalRepository } from './repositories/pessoa-casal.repository.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { SituacaoReligiosaService } from 'src/configuracoes/situacao-religiosa/situacao-religiosa.service.js';
import { ComunidadeService } from 'src/comunidade/comunidade.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';
import { PessoaVisitanteRepository } from 'src/pessoa/repositories/pessoa-visitante.repository.js';
import { BispoRepository } from 'src/pessoa/repositories/bispo.repository.js';
import { PresbiteroRepository } from 'src/pessoa/repositories/presbitero.repository.js';

describe('PessoaService', () => {
  let service: PessoaService;
  let pessoaRepository: PessoaRepository;
  let pessoaCasalRepository: PessoaCasalRepository;
  let situacaoReligiosaService: SituacaoReligiosaService;
  let saoPedroPessoaService: SaoPedroPessoaService;
  let saoPedroContatoService: SaoPedroContatoService;
  let comunidadeService: ComunidadeService;
  let abilityService: CaslAbilityService;

  const saoPedroContatoServiceMock = {
    findExternalContatos: vi.fn(),
    createExternalContato: vi.fn(),
  };
  const saoPedroPessoaServiceMock = {
    findAllPessoas: vi.fn().mockResolvedValue([]),
    getExternalPessoaByCpf: vi.fn(),
    findExternalPessoaByUuid: vi.fn(),
    createExternalPessoa: vi.fn(),
    updateExternalPessoa: vi.fn(),
  };
  const comunidadeServiceMock = {
    validarComunidadeDentroDoEscopoDeAtualizacao: vi.fn(),
    adicionarPessoa: vi.fn(),
  };
  const pessoaRepositoryMock = {
    create: vi.fn(),
    deletePorId: vi.fn(),
    findManyParaListagem: vi.fn(),
    findDetalhadoOrThrow: vi.fn(),
    findUniquePorExternalId: vi.fn(),
    findBasicoPorIdOrThrow: vi.fn(),
    findNoEscopo: vi.fn(),
    findUniqueOrThrowPorId: vi.fn(),
    updatePorId: vi.fn(),
  };
  const pessoaCasalRepositoryMock = {
    create: vi.fn(),
    findFirst: vi.fn(),
  };
  const pessoaVisitanteRepositoryMock = {
    findManyAtivos: vi.fn().mockResolvedValue([]),
  };
  const bispoRepositoryMock = {
    findManySemPessoa: vi.fn().mockResolvedValue([]),
    findByPessoaId: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({ id: 1 }),
    deleteByPessoaId: vi.fn().mockResolvedValue({ count: 0 }),
  };
  const presbiteroRepositoryMock = {
    findManySemPessoa: vi.fn().mockResolvedValue([]),
    findByPessoaId: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({ id: 1 }),
    deleteByPessoaId: vi.fn().mockResolvedValue({ count: 0 }),
  };

  const externalPessoa = {
    id: 999,
    externalId: 'uuid-externo',
    nome: 'Maria Silva',
    conhecidoPor: 'Maria',
    cpf: '12345678901',
    sexo: 'F',
    nacionalidade: 'brasileira',
    dataNascimento: new Date('1990-01-01'),
    foto: null,
    ativo: true,
    estadoCivil: 'SOLTEIRO',
    escolaridade: 'ANALFABETO',
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
  };

  const pessoaLocal = {
    id: 1,
    externalId: 'uuid-externo',
    ativo: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
    pessoaCarismas: [],
    enderecos: [],
    comunidadePessoas: [],
  };

  const enderecoVisitante = {
    id: 1,
    cep: '14400000',
    logradouro: 'Rua General Telles',
    numero: '351',
    bairro: 'Centro',
    observacao: 'Endereço de teste',
    cidade: {
      id: 1,
      nome: 'Franca',
      estado: {
        id: 1,
        nome: 'São Paulo',
        sigla: 'SP',
        pais: { id: 1, nome: 'Brasil' },
      },
    },
  };

  const dioceseVisitante = {
    id: 1,
    descricao: 'Arquidiocese de São Paulo',
    tipoDiocese: { id: 1, descricao: 'Arquidiocese' },
    endereco: enderecoVisitante,
  };

  const paroquiaVisitante = {
    id: 3,
    descricao: 'Paróquia São José',
    endereco: enderecoVisitante,
    diocese: dioceseVisitante,
    setor: {
      id: 1,
      descricao: 'Setor 1',
      ativo: true,
      regiaoId: 1,
      cadastradoPorId: null,
      atualizadoPorId: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    comunidades: [],
  };

  const dioceseBispo = {
    id: 2,
    descricao: 'Diocese de Campinas',
    tipoDiocese: { id: 1, descricao: 'Diocese' },
    endereco: enderecoVisitante,
  };

  const bispoSemPessoa = {
    id: 20,
    nome: 'Dom Pedro',
    tituloEclesial: 'BISPO',
    dataNascimento: null,
    funcaoNaDiocese: 'Bispo auxiliar',
    numeroTelefone: null,
    tipoTelefone: null,
    email: 'dompedro@exemplo.com',
    observacao: null,
    dioceseId: 2,
    diocese: dioceseBispo,
    pessoaId: null,
    cadastradoPorId: null,
    atualizadoPorId: null,
    createdAt: new Date('2026-02-01T00:00:00.000Z'),
    updatedAt: new Date('2026-02-01T00:00:00.000Z'),
  };

  const presbiteroSemPessoa = {
    id: 30,
    nome: 'Padre João',
    nomeConhecido: 'João',
    dataNascimento: null,
    funcaoParoquial: 'PAROCO',
    numeroTelefone: null,
    tipoTelefone: null,
    email: null,
    observacao: null,
    paroquiaId: 3,
    paroquia: paroquiaVisitante,
    pessoaId: null,
    cadastradoPorId: null,
    atualizadoPorId: null,
    createdAt: new Date('2026-03-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    pessoaVisitanteRepositoryMock.findManyAtivos.mockResolvedValue([]);
    bispoRepositoryMock.findManySemPessoa.mockResolvedValue([]);
    presbiteroRepositoryMock.findManySemPessoa.mockResolvedValue([]);
    bispoRepositoryMock.findByPessoaId.mockResolvedValue(null);
    presbiteroRepositoryMock.findByPessoaId.mockResolvedValue(null);
    bispoRepositoryMock.create.mockResolvedValue({ id: 1 });
    presbiteroRepositoryMock.create.mockResolvedValue({ id: 1 });
    bispoRepositoryMock.deleteByPessoaId.mockResolvedValue({ count: 0 });
    presbiteroRepositoryMock.deleteByPessoaId.mockResolvedValue({ count: 0 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PessoaService,
        CaslAbilityService,
        { provide: PessoaRepository, useValue: pessoaRepositoryMock },
        {
          provide: PessoaCasalRepository,
          useValue: pessoaCasalRepositoryMock,
        },
        {
          provide: PessoaVisitanteRepository,
          useValue: pessoaVisitanteRepositoryMock,
        },
        {
          provide: BispoRepository,
          useValue: bispoRepositoryMock,
        },
        {
          provide: PresbiteroRepository,
          useValue: presbiteroRepositoryMock,
        },
        {
          provide: SituacaoReligiosaService,
          useValue: {
            create: vi.fn(),
            findAll: vi.fn(),
            findOne: vi.fn(),
            update: vi.fn(),
            remove: vi.fn(),
          },
        },
        {
          provide: SaoPedroPessoaService,
          useValue: saoPedroPessoaServiceMock,
        },
        {
          provide: SaoPedroContatoService,
          useValue: saoPedroContatoServiceMock,
        },
        {
          provide: ComunidadeService,
          useValue: comunidadeServiceMock,
        },
      ],
    }).compile();

    service = await module.resolve<PessoaService>(PessoaService);
    pessoaRepository = module.get<PessoaRepository>(PessoaRepository);
    pessoaCasalRepository = module.get<PessoaCasalRepository>(
      PessoaCasalRepository,
    );
    saoPedroPessoaService = module.get<SaoPedroPessoaService>(
      SaoPedroPessoaService,
    );
    saoPedroContatoService = module.get<SaoPedroContatoService>(
      SaoPedroContatoService,
    );
    situacaoReligiosaService = module.get<SituacaoReligiosaService>(
      SituacaoReligiosaService,
    );
    comunidadeService = module.get<ComunidadeService>(ComunidadeService);
    abilityService =
      await module.resolve<CaslAbilityService>(CaslAbilityService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(pessoaRepository).toBeDefined();
    expect(pessoaCasalRepository).toBeDefined();
    expect(situacaoReligiosaService).toBeDefined();
    expect(comunidadeService).toBeDefined();
    expect(abilityService).toBeDefined();
    expect(saoPedroPessoaService).toBeDefined();
    expect(saoPedroContatoService).toBeDefined();
  });

  it('analisarCPF deve rejeitar CPF com dígitos verificadores inválidos', async () => {
    await expect(service.analisarCPF('52998224724')).rejects.toThrow(
      BadRequestException,
    );
    expect(
      saoPedroPessoaServiceMock.getExternalPessoaByCpf,
    ).not.toHaveBeenCalled();
  });

  it('analisarCPF deve rejeitar CPFs com todos os dígitos iguais', async () => {
    await expect(service.analisarCPF('11111111111')).rejects.toThrow(
      BadRequestException,
    );
    expect(
      saoPedroPessoaServiceMock.getExternalPessoaByCpf,
    ).not.toHaveBeenCalled();
  });

  it('analisarCPF deve aceitar um CPF válido', async () => {
    await service.analisarCPF('52998224725');

    expect(
      saoPedroPessoaServiceMock.getExternalPessoaByCpf,
    ).toHaveBeenCalledWith('52998224725');
  });

  it('analisarCPF deve permitir CPF não informado', async () => {
    await service.analisarCPF(undefined);
    await service.analisarCPF('');
    await service.analisarCPF(null);

    expect(
      saoPedroPessoaServiceMock.getExternalPessoaByCpf,
    ).not.toHaveBeenCalled();
  });

  it('findOneByCpf deve incluir os contatos buscados na Sao Pedro', async () => {
    const contatos = [
      {
        id: 1,
        pessoaId: 999,
        tipoTelefone: 'CELULAR',
        telefone: '11987654321',
        contatoPrincipal: true,
      },
    ];

    saoPedroPessoaServiceMock.getExternalPessoaByCpf.mockResolvedValue(
      externalPessoa,
    );
    pessoaRepositoryMock.findUniquePorExternalId.mockResolvedValue(pessoaLocal);
    saoPedroContatoServiceMock.findExternalContatos.mockResolvedValue(contatos);

    const result = await service.findOneByCpf('12345678901');

    expect(saoPedroContatoServiceMock.findExternalContatos).toHaveBeenCalledWith(
      'uuid-externo',
    );
    expect(result.contatos).toEqual(contatos);
  });

  it('findOneByCpf deve retornar contatos vazio quando a busca falha', async () => {
    saoPedroPessoaServiceMock.getExternalPessoaByCpf.mockResolvedValue(
      externalPessoa,
    );
    pessoaRepositoryMock.findUniquePorExternalId.mockResolvedValue(pessoaLocal);
    saoPedroContatoServiceMock.findExternalContatos.mockRejectedValue(
      new Error('falha externa'),
    );

    const result = await service.findOneByCpf('12345678901');

    expect(result.contatos).toEqual([]);
  });

  it('update deve negar quando o usuário não tem permissão de atualização', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 'usuario-nao-identificado',
      role: UserRoleEnum.NAO_IDENTIFICADO,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    await expect(service.update(1, {}, autorId)).rejects.toThrow(
      'Você não tem permissão para update pessoa',
    );
    expect(pessoaRepositoryMock.findNoEscopo).not.toHaveBeenCalled();
  });

  const setAdminAbility = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
    pessoaRepositoryMock.findNoEscopo.mockResolvedValue(pessoaLocal);
  };

  const setSecretariaAbility = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 'usuario-secretaria',
      role: UserRoleEnum.SECRETARIA_PAROQUIA,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);
    pessoaRepositoryMock.findNoEscopo.mockResolvedValue(pessoaLocal);
  };

  it('update não valida CPF quando o CPF não é informado', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(saoPedroPessoaServiceMock.getExternalPessoaByCpf).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('update não valida CPF quando o CPF informado é igual ao atual', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);

    await service.update(1, { cpf: '12345678901' }, autorId);

    expect(saoPedroPessoaServiceMock.getExternalPessoaByCpf).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('update aceita um CPF novo válido e não registrado', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.getExternalPessoaByCpf.mockResolvedValue(null);

    await service.update(1, { cpf: '52998224725' }, autorId);

    expect(
      saoPedroPessoaServiceMock.getExternalPessoaByCpf,
    ).toHaveBeenCalledWith('52998224725');
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('update rejeita CPF novo inválido', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);

    await expect(
      service.update(1, { cpf: '52998224724' }, autorId),
    ).rejects.toThrow(
      BadRequestException,
    );
    expect(saoPedroPessoaServiceMock.getExternalPessoaByCpf).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).not.toHaveBeenCalled();
  });

  it('update rejeita CPF novo já cadastrado no sistema', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.getExternalPessoaByCpf.mockResolvedValue(
      externalPessoa,
    );
    pessoaRepositoryMock.findUniquePorExternalId.mockResolvedValue(pessoaLocal);

    await expect(
      service.update(1, { cpf: '52998224725' }, autorId),
    ).rejects.toThrow(
      ConflictException,
    );
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).not.toHaveBeenCalled();
  });

  it('update grava o usuário autenticado em atualizadoPorId após sucesso', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(pessoaRepositoryMock.updatePorId).toHaveBeenCalledWith(1, {
      atualizadoPorId: autorId,
    });
  });

  it('update não grava autoria quando a atualização externa falha', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockRejectedValue(
      new Error('falha externa'),
    );

    await expect(
      service.update(1, { nome: 'Novo Nome' }, autorId),
    ).rejects.toThrow('falha externa');

    expect(pessoaRepositoryMock.updatePorId).not.toHaveBeenCalled();
  });

  it('SECRETARIA_PAROQUIA atualiza pessoa com vínculo ativo na paróquia do usuário', async () => {
    setSecretariaAbility();
    const findOne = vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(findOne).toHaveBeenCalledWith(1);
    expect(pessoaRepositoryMock.findNoEscopo).toHaveBeenCalledWith(
      1,
      expect.any(Object),
    );
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('SECRETARIA_PAROQUIA atualiza pessoa sem vínculo ativo com comunidade', async () => {
    setSecretariaAbility();
    const findOne = vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(findOne).toHaveBeenCalledWith(1);
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('SECRETARIA_PAROQUIA atualiza pessoa com vínculo apenas encerrado', async () => {
    setSecretariaAbility();
    const findOne = vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(findOne).toHaveBeenCalledWith(1);
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('SECRETARIA_PAROQUIA atualiza pessoa com vínculos ativos em paróquias próprias e de terceiros', async () => {
    setSecretariaAbility();
    const findOne = vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(findOne).toHaveBeenCalledWith(1);
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('SECRETARIA_PAROQUIA não atualiza pessoa com vínculo ativo em outra paróquia', async () => {
    setSecretariaAbility();
    pessoaRepositoryMock.findNoEscopo.mockResolvedValue(null);
    pessoaRepositoryMock.findUniqueOrThrowPorId.mockResolvedValue(pessoaLocal);
    const findOne = vi.spyOn(service, 'findOne');

    await expect(
      service.update(1, { nome: 'Novo Nome' }, autorId),
    ).rejects.toThrow(ForbiddenException);

    expect(findOne).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).not.toHaveBeenCalled();
    expect(pessoaRepositoryMock.updatePorId).not.toHaveBeenCalled();
  });

  it('update de pessoa inexistente propaga 404', async () => {
    setSecretariaAbility();
    pessoaRepositoryMock.findNoEscopo.mockResolvedValue(null);
    const notFoundError = Object.assign(
      new Error('O registro de Pessoa não foi encontrado.'),
      { code: 'P2025' },
    );
    pessoaRepositoryMock.findUniqueOrThrowPorId.mockRejectedValue(notFoundError);
    const findOne = vi.spyOn(service, 'findOne');

    await expect(
      service.update(1, { nome: 'Novo Nome' }, autorId),
    ).rejects.toBe(notFoundError);

    expect(findOne).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).not.toHaveBeenCalled();
  });

  it('ADMIN atualiza pessoa sem restrição de escopo', async () => {
    setAdminAbility();
    const findOne = vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { nome: 'Novo Nome' }, autorId);

    expect(findOne).toHaveBeenCalledWith(1);
    expect(
      saoPedroPessoaServiceMock.updateExternalPessoa,
    ).toHaveBeenCalled();
  });

  it('create ignora autoria enviada no payload', async () => {
    prepararCriacao();
    const dtoComAutoria = {
      ...createPessoaDto,
      cadastradoPorId: 'usuario-forjado',
      atualizadoPorId: 'usuario-forjado',
    } as unknown as Parameters<PessoaService['create']>[0];

    await service.create(dtoComAutoria, autorId);

    expect(pessoaRepositoryMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        cadastradoPorId: autorId,
        atualizadoPorId: autorId,
      }),
    );
  });

  it('findAll nao busca contatos e omite o campo contatos na listagem', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    saoPedroPessoaServiceMock.findAllPessoas.mockResolvedValue([externalPessoa]);
    pessoaRepositoryMock.findManyParaListagem.mockResolvedValue([pessoaLocal]);

    const result = await service.findAll(1, 1);

    expect(
      saoPedroContatoServiceMock.findExternalContatos,
    ).toHaveBeenCalledTimes(0);
    expect(result).toHaveLength(1);
    expect(result[0].contatos).toBeUndefined();
  });

  it('findAll mescla pessoas e visitantes com o discriminador de origem', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    saoPedroPessoaServiceMock.findAllPessoas.mockResolvedValue([externalPessoa]);
    pessoaRepositoryMock.findManyParaListagem.mockResolvedValue([pessoaLocal]);
    pessoaVisitanteRepositoryMock.findManyAtivos.mockResolvedValue([
      {
        id: 10,
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        ativo: true,
        dioceseId: null,
        paroquiaId: 3,
        diocese: null,
        paroquia: paroquiaVisitante,
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
        createdAt: new Date('2026-02-01T00:00:00.000Z'),
        updatedAt: new Date('2026-02-01T00:00:00.000Z'),
      },
    ]);

    const result = await service.findAll(1, 10);

    expect(pessoaRepositoryMock.findManyParaListagem).toHaveBeenCalledWith({
      where: {},
      skip: 0,
      take: 10,
    });
    expect(pessoaVisitanteRepositoryMock.findManyAtivos).toHaveBeenCalledWith({
      take: 10,
    });
    expect(result.map((item) => item?.origem)).toEqual([
      'PESSOA_VISITANTE',
      'PESSOA',
    ]);
    expect(result[0]).toEqual({
      id: 10,
      nome: 'Padre João',
      descricao: 'Diocese de São Paulo',
      tipo: 'PADRE',
      ativo: true,
      paroquia: expect.objectContaining({
        id: 3,
        descricao: 'Paróquia São José',
        diocese: expect.objectContaining({
          descricao: 'Arquidiocese de São Paulo',
        }),
      }),
      origem: 'PESSOA_VISITANTE',
    });
    expect(result[0]).not.toHaveProperty('diocese');
    expect(result[0]).not.toHaveProperty('dioceseId');
    expect(result[0]).not.toHaveProperty('paroquiaId');
  });

  it('findAll aplica page e limit sobre o conjunto unificado', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    const pessoaMaisNova = {
      ...pessoaLocal,
      id: 2,
      externalId: 'uuid-externo-2',
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
    };
    const pessoaMaisAntiga = {
      ...pessoaLocal,
      id: 1,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    };
    const visitanteMaisNovo = {
      id: 11,
      nome: 'Dom Pedro',
      descricao: 'Diocese de Campinas',
      tipo: 'BISPO',
      ativo: true,
      dioceseId: 2,
      paroquiaId: null,
      diocese: {
        ...dioceseVisitante,
        id: 2,
        descricao: 'Diocese de Campinas',
      },
      paroquia: null,
      cadastradoPorId: 'usuario-autor',
      atualizadoPorId: 'usuario-autor',
      createdAt: new Date('2026-01-04T00:00:00.000Z'),
      updatedAt: new Date('2026-01-04T00:00:00.000Z'),
    };
    const visitanteMaisAntigo = {
      ...visitanteMaisNovo,
      id: 10,
      nome: 'Padre João',
      tipo: 'PADRE',
      dioceseId: null,
      paroquiaId: 3,
      diocese: null,
      paroquia: paroquiaVisitante,
      createdAt: new Date('2026-01-03T00:00:00.000Z'),
      updatedAt: new Date('2026-01-03T00:00:00.000Z'),
    };

    saoPedroPessoaServiceMock.findAllPessoas.mockResolvedValue([
      { ...externalPessoa, externalId: 'uuid-externo' },
      { ...externalPessoa, externalId: 'uuid-externo-2' },
    ]);
    pessoaRepositoryMock.findManyParaListagem.mockResolvedValue([
      pessoaMaisNova,
      pessoaMaisAntiga,
    ]);
    pessoaVisitanteRepositoryMock.findManyAtivos.mockResolvedValue([
      visitanteMaisNovo,
      visitanteMaisAntigo,
    ]);

    const result = await service.findAll(2, 1);

    expect(pessoaRepositoryMock.findManyParaListagem).toHaveBeenCalledWith({
      where: {},
      skip: 0,
      take: 2,
    });
    expect(pessoaVisitanteRepositoryMock.findManyAtivos).toHaveBeenCalledWith({
      take: 2,
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(
      expect.objectContaining({ id: 10, origem: 'PESSOA_VISITANTE' }),
    );
  });

  it('findAll inclui bispos e presbiteros com origem propria', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    saoPedroPessoaServiceMock.findAllPessoas.mockResolvedValue([externalPessoa]);
    pessoaRepositoryMock.findManyParaListagem.mockResolvedValue([pessoaLocal]);
    bispoRepositoryMock.findManySemPessoa.mockResolvedValue([bispoSemPessoa]);
    presbiteroRepositoryMock.findManySemPessoa.mockResolvedValue([
      presbiteroSemPessoa,
    ]);

    const result = await service.findAll(1, 10);

    expect(bispoRepositoryMock.findManySemPessoa).toHaveBeenCalledWith({
      take: 10,
    });
    expect(presbiteroRepositoryMock.findManySemPessoa).toHaveBeenCalledWith({
      take: 10,
    });
    expect(result.map((item) => item?.origem)).toEqual([
      'PRESBITERO',
      'BISPO',
      'PESSOA',
    ]);
    expect(result[0]).toEqual({
      id: 30,
      nome: 'Padre João',
      nomeConhecido: 'João',
      funcaoParoquial: 'PAROCO',
      paroquia: expect.objectContaining({
        id: 3,
        descricao: 'Paróquia São José',
      }),
      origem: 'PRESBITERO',
    });
    expect(result[0]).not.toHaveProperty('paroquiaId');
    expect(result[0]).not.toHaveProperty('pessoaId');
    expect(result[1]).toEqual({
      id: 20,
      nome: 'Dom Pedro',
      tituloEclesial: 'BISPO',
      funcaoNaDiocese: 'Bispo auxiliar',
      email: 'dompedro@exemplo.com',
      diocese: expect.objectContaining({
        id: 2,
        descricao: 'Diocese de Campinas',
      }),
      origem: 'BISPO',
    });
    expect(result[1]).not.toHaveProperty('dioceseId');
    expect(result[1]).not.toHaveProperty('pessoaId');
  });

  it('findAll deduplica bispo e presbitero vinculados a uma pessoa', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    saoPedroPessoaServiceMock.findAllPessoas.mockResolvedValue([externalPessoa]);
    pessoaRepositoryMock.findManyParaListagem.mockResolvedValue([pessoaLocal]);
    bispoRepositoryMock.findManySemPessoa.mockResolvedValue([
      { ...bispoSemPessoa, pessoaId: pessoaLocal.id },
    ]);
    presbiteroRepositoryMock.findManySemPessoa.mockResolvedValue([
      { ...presbiteroSemPessoa, pessoaId: pessoaLocal.id },
    ]);

    const result = await service.findAll(1, 10);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(
      expect.objectContaining({ id: pessoaLocal.id, origem: 'PESSOA' }),
    );
  });

  it('findAll omite pessoa sem dados externos mas mantém os visitantes', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (service as any).abilityService.createForUser({
      id: 1,
      role: UserRoleEnum.ADMIN,
    } as unknown as Parameters<CaslAbilityService['createForUser']>[0]);

    saoPedroPessoaServiceMock.findAllPessoas.mockResolvedValue([]);
    pessoaRepositoryMock.findManyParaListagem.mockResolvedValue([pessoaLocal]);
    pessoaVisitanteRepositoryMock.findManyAtivos.mockResolvedValue([
      {
        id: 10,
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        ativo: true,
        dioceseId: null,
        paroquiaId: 3,
        diocese: null,
        paroquia: paroquiaVisitante,
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
        createdAt: new Date('2026-02-01T00:00:00.000Z'),
        updatedAt: new Date('2026-02-01T00:00:00.000Z'),
      },
    ]);

    const result = await service.findAll(1, 10);

    expect(result).toHaveLength(1);
    expect(result[0]?.origem).toBe('PESSOA_VISITANTE');
  });

  const createPessoaDto = {
    nome: 'Maria Silva Santos',
    conhecidoPor: 'Maria',
    nacionalidade: 'brasileira',
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
  } as unknown as Parameters<PessoaService['create']>[0];

  const autorId = 'usuario-autor';

  const prepararCriacao = () => {
    setAdminAbility();
    vi.mocked(situacaoReligiosaService.findOne).mockResolvedValue({
      id: 1,
      descricao: 'LEIGO',
    } as never);
    saoPedroPessoaServiceMock.createExternalPessoa.mockResolvedValue(
      externalPessoa,
    );
    pessoaRepositoryMock.create.mockResolvedValue(pessoaLocal);
  };

  it('create com comunidadeId valida o escopo ANTES de criar a pessoa em 403/404', async () => {
    prepararCriacao();
    comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao.mockRejectedValue(
      new ForbiddenException('Você não tem permissão'),
    );

    await expect(service.create(createPessoaDto, autorId, 10)).rejects.toThrow(
      ForbiddenException,
    );

    expect(
      comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao,
    ).toHaveBeenCalledWith(10);
    expect(
      saoPedroPessoaServiceMock.createExternalPessoa,
    ).not.toHaveBeenCalled();
    expect(pessoaRepositoryMock.create).not.toHaveBeenCalled();
  });

  it('create cria a pessoa e depois vincula à comunidade', async () => {
    prepararCriacao();
    comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao.mockResolvedValue(
      {},
    );
    comunidadeServiceMock.adicionarPessoa.mockResolvedValue({});

    const result = await service.create(createPessoaDto, autorId, 10);

    expect(
      comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao,
    ).toHaveBeenCalledWith(10);
    expect(
      saoPedroPessoaServiceMock.createExternalPessoa,
    ).toHaveBeenCalledWith(createPessoaDto);
    expect(pessoaRepositoryMock.create).toHaveBeenCalledWith({
      externalId: externalPessoa.externalId,
      situacaoReligiosaId: 1,
      cadastradoPorId: autorId,
      atualizadoPorId: autorId,
    });
    expect(comunidadeServiceMock.adicionarPessoa).toHaveBeenCalledWith(
      10,
      1,
      autorId,
    );
    expect(result.id).toBe(1);
  });

  it('create desfaz o cadastro local da pessoa quando o vínculo falha', async () => {
    prepararCriacao();
    comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao.mockResolvedValue(
      {},
    );
    const erroVinculo = new Error('Falha ao vincular');
    comunidadeServiceMock.adicionarPessoa.mockRejectedValue(erroVinculo);

    await expect(service.create(createPessoaDto, autorId, 10)).rejects.toThrow(
      'Falha ao vincular',
    );

    expect(pessoaRepositoryMock.deletePorId).toHaveBeenCalledWith(1);
  });

  it('create sem comunidadeId não valida vínculo nem adiciona à comunidade', async () => {
    prepararCriacao();

    const result = await service.create(createPessoaDto, autorId);

    expect(
      comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao,
    ).not.toHaveBeenCalled();
    expect(comunidadeServiceMock.adicionarPessoa).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.createExternalPessoa,
    ).toHaveBeenCalled();
    expect(result.id).toBe(1);
  });

  it('create propaga a falha quando a escrita local falha após criar a pessoa externa', async () => {
    prepararCriacao();
    const erroLocal = new Error('Falha ao perseguir pessoa localmente');
    pessoaRepositoryMock.create.mockRejectedValue(erroLocal);

    await expect(service.create(createPessoaDto, autorId)).rejects.toThrow(
      'Falha ao perseguir pessoa localmente',
    );

    expect(
      saoPedroPessoaServiceMock.createExternalPessoa,
    ).toHaveBeenCalledWith(createPessoaDto);
  });

  it('create reutiliza pessoa externa já existente pelo CPF em vez de criar duplicata', async () => {
    setAdminAbility();
    vi.mocked(situacaoReligiosaService.findOne).mockResolvedValue({
      id: 1,
      descricao: 'LEIGO',
    } as never);
    // Falha de escrita local anterior deixou a pessoa apenas na API externa.
    saoPedroPessoaServiceMock.getExternalPessoaByCpf.mockResolvedValue(
      externalPessoa,
    );
    pessoaRepositoryMock.findUniquePorExternalId.mockResolvedValue(null);
    pessoaRepositoryMock.create.mockResolvedValue(pessoaLocal);

    const dtoComCpf = {
      ...createPessoaDto,
      cpf: '52998224725',
    } as unknown as Parameters<PessoaService['create']>[0];

    const result = await service.create(dtoComCpf, autorId);

    expect(
      saoPedroPessoaServiceMock.createExternalPessoa,
    ).not.toHaveBeenCalled();
    expect(
      saoPedroPessoaServiceMock.getExternalPessoaByCpf,
    ).toHaveBeenCalledWith('52998224725');
    expect(pessoaRepositoryMock.create).toHaveBeenCalledWith({
      externalId: externalPessoa.externalId,
      situacaoReligiosaId: 1,
      cadastradoPorId: autorId,
      atualizadoPorId: autorId,
    });
    expect(result.id).toBe(1);
  });

  const prepararCriacaoComSituacao = (descricao: string) => {
    prepararCriacao();
    vi.mocked(situacaoReligiosaService.findOne).mockResolvedValue({
      id: 9,
      descricao,
    } as never);
  };

  it.each(['Bispo', 'Papa', 'Cardeal'])(
    'create com situação %s projeta um bispo',
    async (descricao) => {
      prepararCriacaoComSituacao(descricao);

      await service.create(createPessoaDto, autorId);

      expect(bispoRepositoryMock.create).toHaveBeenCalledWith({
        nome: externalPessoa.nome,
        pessoaId: pessoaLocal.id,
        cadastradoPorId: autorId,
        atualizadoPorId: autorId,
      });
      expect(presbiteroRepositoryMock.create).not.toHaveBeenCalled();
    },
  );

  it.each(['Presbítero', 'Diácono'])(
    'create com situação %s projeta um presbítero',
    async (descricao) => {
      prepararCriacaoComSituacao(descricao);

      await service.create(createPessoaDto, autorId);

      expect(presbiteroRepositoryMock.create).toHaveBeenCalledWith({
        nome: externalPessoa.nome,
        pessoaId: pessoaLocal.id,
        cadastradoPorId: autorId,
        atualizadoPorId: autorId,
      });
      expect(bispoRepositoryMock.create).not.toHaveBeenCalled();
    },
  );

  it.each(['Leigo', 'Arcebispo'])(
    'create com situação %s não projeta clero',
    async (descricao) => {
      prepararCriacaoComSituacao(descricao);

      await service.create(createPessoaDto, autorId);

      expect(bispoRepositoryMock.create).not.toHaveBeenCalled();
      expect(presbiteroRepositoryMock.create).not.toHaveBeenCalled();
    },
  );

  it('create com comunidadeId projeta clero sem diocese nem paróquia', async () => {
    prepararCriacaoComSituacao('Bispo');
    comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao.mockResolvedValue(
      {},
    );
    comunidadeServiceMock.adicionarPessoa.mockResolvedValue({});

    await service.create(createPessoaDto, autorId, 10);

    expect(bispoRepositoryMock.create).toHaveBeenCalledWith({
      nome: externalPessoa.nome,
      pessoaId: pessoaLocal.id,
      cadastradoPorId: autorId,
      atualizadoPorId: autorId,
    });
    expect(bispoRepositoryMock.create).not.toHaveBeenCalledWith(
      expect.objectContaining({ dioceseId: expect.anything() }),
    );
  });

  it('create não duplica projeção quando já existe clero para o pessoaId', async () => {
    prepararCriacaoComSituacao('Bispo');
    bispoRepositoryMock.findByPessoaId.mockResolvedValue({ id: 50 });

    await service.create(createPessoaDto, autorId);

    expect(bispoRepositoryMock.create).not.toHaveBeenCalled();
  });

  it('create trata P2002 da unique pessoaId como projeção já existente', async () => {
    prepararCriacaoComSituacao('Bispo');
    bispoRepositoryMock.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicado', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['pessoaId'] },
      }),
    );

    await expect(
      service.create(createPessoaDto, autorId),
    ).resolves.toBeDefined();
    expect(pessoaRepositoryMock.deletePorId).not.toHaveBeenCalled();
  });

  it('create propaga P2002 de outra constraint', async () => {
    prepararCriacaoComSituacao('Bispo');
    bispoRepositoryMock.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicado', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['nome'] },
      }),
    );

    await expect(service.create(createPessoaDto, autorId)).rejects.toThrow(
      'duplicado',
    );
    expect(pessoaRepositoryMock.deletePorId).toHaveBeenCalledWith(
      pessoaLocal.id,
    );
  });

  it('create desfaz a pessoa quando a projeção de clero falha', async () => {
    prepararCriacaoComSituacao('Bispo');
    bispoRepositoryMock.create.mockRejectedValue(
      new Error('falha na projeção'),
    );

    await expect(service.create(createPessoaDto, autorId)).rejects.toThrow(
      'falha na projeção',
    );

    expect(bispoRepositoryMock.deleteByPessoaId).toHaveBeenCalledWith(
      pessoaLocal.id,
    );
    expect(pessoaRepositoryMock.deletePorId).toHaveBeenCalledWith(
      pessoaLocal.id,
    );
  });

  it('create remove a projeção antes de excluir a pessoa quando o vínculo falha', async () => {
    prepararCriacaoComSituacao('Presbítero');
    comunidadeServiceMock.validarComunidadeDentroDoEscopoDeAtualizacao.mockResolvedValue(
      {},
    );
    comunidadeServiceMock.adicionarPessoa.mockRejectedValue(
      new Error('Falha ao vincular'),
    );

    await expect(service.create(createPessoaDto, autorId, 10)).rejects.toThrow(
      'Falha ao vincular',
    );

    expect(presbiteroRepositoryMock.deleteByPessoaId).toHaveBeenCalledWith(
      pessoaLocal.id,
    );
    expect(
      presbiteroRepositoryMock.deleteByPessoaId.mock.invocationCallOrder[0],
    ).toBeLessThan(
      pessoaRepositoryMock.deletePorId.mock.invocationCallOrder[0],
    );
  });

  it('update de situação religiosa não projeta clero', async () => {
    setAdminAbility();
    vi.spyOn(service, 'findOne').mockResolvedValue({
      id: 1,
      externalId: 'uuid-externo',
      cpf: '12345678901',
    } as unknown as Awaited<ReturnType<PessoaService['findOne']>>);
    vi.mocked(situacaoReligiosaService.findOne).mockResolvedValue({
      id: 9,
      descricao: 'Bispo',
    } as never);
    saoPedroPessoaServiceMock.updateExternalPessoa.mockResolvedValue({});

    await service.update(1, { situacaoReligiosa: { id: 9 } }, autorId);

    expect(bispoRepositoryMock.create).not.toHaveBeenCalled();
    expect(presbiteroRepositoryMock.create).not.toHaveBeenCalled();
    expect(bispoRepositoryMock.findByPessoaId).not.toHaveBeenCalled();
    expect(presbiteroRepositoryMock.findByPessoaId).not.toHaveBeenCalled();
  });
});