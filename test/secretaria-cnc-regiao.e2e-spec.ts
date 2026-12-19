/* eslint-disable @typescript-eslint/no-explicit-any */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from './test-setup.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';
import { PrismaService } from 'src/prisma.service.js';
import {
  mockSaoPedroPessoaService,
  mockSaoPedroContatoService,
} from './mocks/sao-pedro-api-mock.js';

describe('SecretariaCncEscopoRegiao (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const sufixo = Date.now();
  const equipesTeste: number[] = [];

  let tokenCnc = '';
  let cncUserId = '';

  let paroquiaPropria: { id: number };
  let paroquiaExterna: { id: number };
  let comunidadePropria: { id: number; numeroDaComunidade: number };
  let comunidadePropria2: { id: number };
  let comunidadeExterna: { id: number };
  let enderecoExternoId = 0;
  let setorExternoId = 0;
  let regiaoExternaId = 0;

  let pessoaPropria: { id: number; externalId: string };
  let pessoaOutra: { id: number; externalId: string };
  let pessoaSemVinculo: { id: number; externalId: string };
  let pessoaCasal1: { id: number; externalId: string };
  let pessoaCasal2: { id: number; externalId: string };
  let pessoaCasalOutraComunidade1: { id: number; externalId: string };
  let pessoaCasalOutraComunidade2: { id: number; externalId: string };
  let carismaId: number;

  const externalPessoas = new Map<string, any>();

  const externalPessoaMock = (
    externalId: string,
    nome: string,
    sexo: 'M' | 'F',
  ) => ({
    id: 1,
    externalId,
    nome,
    cpf: '12345678901',
    estadoCivil: 'C',
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
    escolaridade: 'ANALFABETO',
    nacionalidade: 'brasileira',
    sexo,
    conhecidoPor: nome,
    foto: null,
    ativo: true,
    dataNascimento: new Date('1990-01-01'),
  });

  const criarPessoa = async (
    externalId: string,
    nome: string,
    sexo: 'M' | 'F',
  ) => {
    const external = externalPessoaMock(externalId, nome, sexo);
    externalPessoas.set(externalId, external);

    return prisma.pessoa.create({
      data: {
        externalId,
        situacaoReligiosaId: 1,
      },
    });
  };

  const criarVinculo = async (pessoaId: number, comunidadeId: number) => {
    await prisma.comunidadePessoa.create({
      data: {
        pessoaId,
        comunidadeId,
        dataEntrada: new Date(),
      },
    });
  };

  const criarParoquiaEmOutraRegiao = async () => {
    const cidade = await prisma.cidade.findFirstOrThrow({
      where: { nome: 'Franca' },
    });

    const regiao = await prisma.regiao.create({
      data: {
        descricao: `Regiao externa ${sufixo}`.slice(0, 100),
        macroRegiaoId: 1,
      },
    });
    regiaoExternaId = regiao.id;

    const setor = await prisma.setor.create({
      data: {
        descricao: `Setor externo ${sufixo}`.slice(0, 50),
        regiaoId: regiao.id,
      },
    });
    setorExternoId = setor.id;

    const endereco = await prisma.endereco.create({
      data: {
        cep: '14400000',
        logradouro: 'Rua de Outra Região',
        numero: '5',
        bairro: 'Centro',
        cidadeId: cidade.id,
      },
    });
    enderecoExternoId = endereco.id;

    return prisma.paroquia.create({
      data: {
        descricao: `Paroquia Externa ${sufixo}`.slice(0, 50),
        dioceseId: 1,
        enderecoId: endereco.id,
        setorId: setor.id,
      },
    });
  };

  beforeAll(async () => {
    app = await setupTestModule([
      {
        provider: SaoPedroPessoaService,
        value: mockSaoPedroPessoaService,
      },
      {
        provider: SaoPedroContatoService,
        value: mockSaoPedroContatoService,
      },
    ]);

    prisma = app.get(PrismaService);

    const cnc = await prisma.user.findUniqueOrThrow({
      where: { email: 'secretaria-cnc@admin.com' },
      include: { usuarioRegioes: true },
    });
    cncUserId = cnc.id;

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'secretaria-cnc@admin.com', password: 'admin' });
    tokenCnc = login.body.data.access_token;

    const regiaoId = cnc.usuarioRegioes[0].regiaoId;
    const setorProprio = await prisma.setor.findFirstOrThrow({
      where: { regiaoId },
    });
    paroquiaPropria = await prisma.paroquia.findFirstOrThrow({
      where: { setorId: setorProprio.id },
    });
    comunidadePropria = await prisma.comunidade.findFirstOrThrow({
      where: { paroquiaId: paroquiaPropria.id },
    });
    comunidadePropria2 = await prisma.comunidade.findFirstOrThrow({
      where: {
        paroquiaId: paroquiaPropria.id,
        id: { not: comunidadePropria.id },
      },
    });

    paroquiaExterna = await criarParoquiaEmOutraRegiao();
    comunidadeExterna = await prisma.comunidade.create({
      data: {
        numeroDaComunidade: 1,
        quantidadeMembros: 10,
        paroquiaId: paroquiaExterna.id,
      },
    });

    pessoaPropria = await criarPessoa(
      `cnc-regiao-propria-${sufixo}`,
      'CNC Própria',
      'M',
    );
    await criarVinculo(pessoaPropria.id, comunidadePropria.id);

    pessoaOutra = await criarPessoa(
      `cnc-regiao-outra-${sufixo}`,
      'CNC Outra',
      'F',
    );
    await criarVinculo(pessoaOutra.id, comunidadeExterna.id);

    pessoaSemVinculo = await criarPessoa(
      `cnc-regiao-sem-vinculo-${sufixo}`,
      'CNC Sem Vínculo',
      'M',
    );

    pessoaCasal1 = await criarPessoa(
      `cnc-regiao-casal-1-${sufixo}`,
      'CNC Casal 1',
      'M',
    );
    await criarVinculo(pessoaCasal1.id, comunidadePropria.id);

    pessoaCasal2 = await criarPessoa(
      `cnc-regiao-casal-2-${sufixo}`,
      'CNC Casal 2',
      'F',
    );
    await criarVinculo(pessoaCasal2.id, comunidadePropria.id);

    pessoaCasalOutraComunidade1 = await criarPessoa(
      `cnc-casal-outra-1-${sufixo}`,
      'CNC Casal Outra Comunidade 1',
      'M',
    );
    await criarVinculo(pessoaCasalOutraComunidade1.id, comunidadePropria.id);

    pessoaCasalOutraComunidade2 = await criarPessoa(
      `cnc-casal-outra-2-${sufixo}`,
      'CNC Casal Outra Comunidade 2',
      'F',
    );
    await criarVinculo(
      pessoaCasalOutraComunidade2.id,
      comunidadePropria2.id,
    );

    const carisma = await prisma.carisma.findFirstOrThrow();
    carismaId = carisma.id;

    vi.spyOn(mockSaoPedroPessoaService, 'findAllPessoas').mockResolvedValue(
      [...externalPessoas.values()] as never,
    );
    vi.spyOn(
      mockSaoPedroPessoaService,
      'findExternalPessoaByUuid',
    ).mockImplementation((uuid: string) =>
      Promise.resolve(externalPessoas.get(uuid)),
    );
    vi.spyOn(
      mockSaoPedroPessoaService,
      'getExternalPessoasEstadoCivilCasado',
    ).mockResolvedValue([...externalPessoas.values()] as never);
    vi.spyOn(
      mockSaoPedroPessoaService,
      'updateExternalPessoa',
    ).mockResolvedValue({} as never);
    vi.spyOn(
      mockSaoPedroContatoService,
      'createExternalContato',
    ).mockResolvedValue({
      id: 9101,
      pessoaId: 1,
      tipoTelefone: 'CELULAR',
      telefone: '11987654321',
      contatoPrincipal: true,
    } as never);
    vi.spyOn(
      mockSaoPedroContatoService,
      'updateExternalContato',
    ).mockResolvedValue({
      id: 9101,
      pessoaId: 1,
      tipoTelefone: 'CELULAR',
      telefone: '11987654321',
      contatoPrincipal: true,
    } as never);
    vi.spyOn(
      mockSaoPedroContatoService,
      'findExternalContatos',
    ).mockResolvedValue([] as never);
  });

  afterAll(async () => {
    // Remove pessoas, vínculos e equipes criados para os cenários de equipe
    // (externalIds fake que não existem na API São Pedro quebrariam a listagem
    // /carismas/equipe numa app rodando no mesmo banco de desenvolvimento).
    const pessoasTeste = await prisma.pessoa.findMany({
      where: {
        OR: [
          { externalId: { startsWith: 'cnc-regiao-' } },
          { externalId: { startsWith: 'cnc-casal-outra-' } },
        ],
      },
      select: { id: true },
    });
    const pessoaIds = pessoasTeste.map((p) => p.id);
    if (pessoaIds.length) {
      await prisma.pessoaCarisma.deleteMany({
        where: { pessoaId: { in: pessoaIds } },
      });
      await prisma.comunidadePessoa.deleteMany({
        where: { pessoaId: { in: pessoaIds } },
      });
      await prisma.equipePessoa.deleteMany({
        where: { pessoaId: { in: pessoaIds } },
      });
      await prisma.pessoaCasal.deleteMany({
        where: {
          OR: [
            { pessoaMaridoId: { in: pessoaIds } },
            { pessoaMulherId: { in: pessoaIds } },
          ],
        },
      });
      await prisma.pessoa.deleteMany({ where: { id: { in: pessoaIds } } });
    }

    if (equipesTeste.length) {
      await prisma.equipePessoa.deleteMany({
        where: { equipeId: { in: equipesTeste } },
      });
      await prisma.equipeParoquia.deleteMany({
        where: { equipeId: { in: equipesTeste } },
      });
      await prisma.equipe.deleteMany({
        where: { id: { in: equipesTeste } },
      });
    }

    // Remove a região/setor/paróquia criados para o cenário "de fora" para não
    // afetar as contagens exatas dos e2e do mapa.
    if (paroquiaExterna?.id) {
      await prisma.comunidade.deleteMany({
        where: { paroquiaId: paroquiaExterna.id },
      });
      await prisma.paroquia.deleteMany({ where: { id: paroquiaExterna.id } });
    }
    if (enderecoExternoId) {
      await prisma.endereco.deleteMany({ where: { id: enderecoExternoId } });
    }
    if (setorExternoId) {
      await prisma.setor.deleteMany({ where: { id: setorExternoId } });
    }
    if (regiaoExternaId) {
      await prisma.regiao.deleteMany({ where: { id: regiaoExternaId } });
    }

    await app.close();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('usuário SECRETARIA_CNC está vinculado a uma região', () => {
    expect(cncUserId).toBeDefined();
    expect(paroquiaPropria.id).not.toBe(paroquiaExterna.id);
  });

  it('/comunidade (GET) - 200 | lista apenas comunidades das suas regiões', async () => {
    const response = await request(app.getHttpServer())
      .get('/comunidade')
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(200);
    const ids = response.body.data.map((comunidade: any) => comunidade.id);
    expect(ids).toContain(comunidadePropria.id);
    expect(ids).not.toContain(comunidadeExterna.id);
  });

  it('/comunidade (POST) - 201 | cadastra comunidade em paróquia da sua região', async () => {
    const usados = await prisma.comunidade.findMany({
      where: { paroquiaId: paroquiaPropria.id },
      select: { numeroDaComunidade: true },
    });
    const numeroLivre = Array.from({ length: 30 }, (_, i) => i + 1).find(
      (numero) => !usados.some((c) => c.numeroDaComunidade === numero),
    );

    const response = await request(app.getHttpServer())
      .post('/comunidade')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        numeroDaComunidade: numeroLivre,
        quantidadeMembros: 8,
        paroquiaId: paroquiaPropria.id,
      });

    expect(response.status).toBe(201);
    expect(response.body.data.paroquia.id).toBe(paroquiaPropria.id);
  });

  it('/comunidade (POST) - 403 | não cadastra comunidade em paróquia de outra região', async () => {
    const response = await request(app.getHttpServer())
      .post('/comunidade')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        numeroDaComunidade: 29,
        quantidadeMembros: 8,
        paroquiaId: paroquiaExterna.id,
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it('/comunidade/:id (PATCH) - 403 | não atualiza comunidade de outra região', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/comunidade/${comunidadeExterna.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ quantidadeMembros: 20 });

    expect(response.status).toBe(403);
    expect(response.body.statusCode).toBe(403);
  });

  it('/pessoa (GET) - 200 | mantém a leitura de pessoas irrestrita', async () => {
    const response = await request(app.getHttpServer())
      .get('/pessoa')
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(200);
    const ids = response.body.data.map((pessoa: any) => pessoa.id);
    expect(ids).toEqual(
      expect.arrayContaining([pessoaPropria.id, pessoaOutra.id]),
    );
  });

  it('/pessoa/:id (PATCH) - 200 | atualiza pessoa da sua região', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/pessoa/${pessoaPropria.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Pessoa CNC Própria Atualizada' });

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(pessoaPropria.id);

    const atualizada = await prisma.pessoa.findUniqueOrThrow({
      where: { id: pessoaPropria.id },
    });
    expect(atualizada.atualizadoPorId).toBe(cncUserId);
  });

  it('/pessoa/:id (PATCH) - 200 | atualiza pessoa sem vínculo ativo', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/pessoa/${pessoaSemVinculo.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Pessoa CNC Sem Vínculo Atualizada' });

    expect(response.status).toBe(200);
  });

  it('/pessoa/:id (PATCH) - 403 | não atualiza pessoa de outra região', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/pessoa/${pessoaOutra.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Pessoa CNC Outra Atualizada' });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it('/pessoa/casal (POST) - 201 | cria casal com as duas pessoas na sua região', async () => {
    const response = await request(app.getHttpServer())
      .post('/pessoa/casal')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ pessoaId: pessoaCasal1.id, conjugeId: pessoaCasal2.id });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('pessoaMaridoId');
    expect(response.body.data).toHaveProperty('pessoaMulherId');
  });

  it('/pessoa/casal (POST) - 400 | não cria casal com pessoas de comunidades diferentes', async () => {
    const response = await request(app.getHttpServer())
      .post('/pessoa/casal')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        pessoaId: pessoaCasalOutraComunidade1.id,
        conjugeId: pessoaCasalOutraComunidade2.id,
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain('comunidades diferentes');
  });

  it('/pessoa/casal (POST) - 403 | não cria casal com pessoa de outra região', async () => {
    const response = await request(app.getHttpServer())
      .post('/pessoa/casal')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ pessoaId: pessoaPropria.id, conjugeId: pessoaOutra.id });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it('/pessoa/:id/contato (POST) - 201 | cria contato em pessoa da sua região', async () => {
    const response = await request(app.getHttpServer())
      .post(`/pessoa/${pessoaPropria.id}/contato`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ telefone: '11987654321' });

    expect(response.status).toBe(201);
    expect(mockSaoPedroContatoService.createExternalContato).toHaveBeenCalled();
  });

  it('/pessoa/:id/contato (POST) - 403 | não cria contato em pessoa de outra região', async () => {
    const response = await request(app.getHttpServer())
      .post(`/pessoa/${pessoaOutra.id}/contato`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ telefone: '11987654321' });

    expect(response.status).toBe(403);
    expect(response.body.statusCode).toBe(403);
    expect(
      mockSaoPedroContatoService.createExternalContato,
    ).not.toHaveBeenCalled();
  });

  it('/carismas/pessoa/:pessoaId (POST) - 201 | atualiza carismas de pessoa da sua região', async () => {
    const response = await request(app.getHttpServer())
      .post(`/carismas/pessoa/${pessoaPropria.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ carismaIds: [carismaId] });

    expect(response.status).toBe(201);
    expect(response.body.data.pessoaId).toBe(pessoaPropria.id);
  });

  it('/carismas/pessoa/:pessoaId (POST) - 403 | não atualiza carismas de pessoa de outra região', async () => {
    const response = await request(app.getHttpServer())
      .post(`/carismas/pessoa/${pessoaOutra.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ carismaIds: [carismaId] });

    expect(response.status).toBe(403);
    expect(response.body.statusCode).toBe(403);
  });

  it('/carismas/equipe (GET) - 200 | lista apenas pessoas com carisma para equipe da própria região ou sem vínculo ativo', async () => {
    const carismaCatequistas = await prisma.carisma.findFirstOrThrow({
      where: { descricao: 'Catequistas' },
    });
    await prisma.pessoaCarisma.createMany({
      data: [
        { pessoaId: pessoaPropria.id, carismaId: carismaCatequistas.id },
        { pessoaId: pessoaOutra.id, carismaId: carismaCatequistas.id },
        { pessoaId: pessoaSemVinculo.id, carismaId: carismaCatequistas.id },
      ],
      skipDuplicates: true,
    });

    const response = await request(app.getHttpServer())
      .get('/carismas/equipe')
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(200);
    const ids = response.body.data.map((item: any) => item.pessoa.id);
    expect(ids).toContain(pessoaPropria.id);
    expect(ids).toContain(pessoaSemVinculo.id);
    expect(ids).not.toContain(pessoaOutra.id);
  });

  it('/equipe (POST) - 201 | SECRETARIA_CNC cria equipe com pessoa e paróquia da própria região', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post('/equipe')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: `Equipe CNC região ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaPropria.id,
        pessoas: [{ id: pessoaPropria.id }],
        paroquias: [paroquiaPropria.id],
      });

    equipesTeste.push(response.body.data.id);

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data.responsavelId).toBe(pessoaPropria.id);
    expect(response.body.data.numeroEquipeNaComunidade).toBe(1);
    expect(response.body.data.descricao).toContain(
      `Com. ${comunidadePropria.numeroDaComunidade} - Equipe 1`,
    );
    expect(response.body.data.paroquias).toHaveLength(1);
    expect(response.body.data.paroquias[0].id).toBe(paroquiaPropria.id);

    const vinculo = await prisma.equipeParoquia.findFirstOrThrow({
      where: {
        equipeId: response.body.data.id,
        paroquiaId: paroquiaPropria.id,
      },
    });
    expect(vinculo.cadastradoPorId).toBe(cncUserId);
  });

  it('/equipe (POST) - 403 | SECRETARIA_CNC não cria equipe com pessoa de outra região', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post('/equipe')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: `Equipe CNC outra região pessoa ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaOutra.id,
        pessoas: [{ id: pessoaOutra.id }],
        paroquias: [paroquiaPropria.id],
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);

    const criada = await prisma.equipe.findFirst({
      where: { descricao: `Equipe CNC outra região pessoa ${sufixo}` },
    });
    expect(criada).toBeNull();
  });

  it('/equipe (POST) - 403 | SECRETARIA_CNC não cria equipe com paróquia de outra região', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post('/equipe')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: `Equipe CNC outra região paróquia ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaPropria.id,
        pessoas: [{ id: pessoaPropria.id }],
        paroquias: [paroquiaExterna.id],
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);

    const criada = await prisma.equipe.findFirst({
      where: { descricao: `Equipe CNC outra região paróquia ${sufixo}` },
    });
    expect(criada).toBeNull();
  });

  it('/equipe (POST) - 404 | SECRETARIA_CNC não cria equipe com paróquia inexistente', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post('/equipe')
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: `Equipe CNC paróquia inexistente ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaPropria.id,
        pessoas: [{ id: pessoaPropria.id }],
        paroquias: [999999999],
      });

    expect(response.status).toBe(404);

    const criada = await prisma.equipe.findFirst({
      where: { descricao: `Equipe CNC paróquia inexistente ${sufixo}` },
    });
    expect(criada).toBeNull();
  });

  it('/equipe/:id (PATCH) - 403 | SECRETARIA_CNC não edita equipe de outra região', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const equipe = await prisma.equipe.create({
      data: {
        descricao: `Equipe CNC patch outra região ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    equipesTeste.push(equipe.id);
    await prisma.equipeParoquia.create({
      data: { equipeId: equipe.id, paroquiaId: paroquiaExterna.id },
    });

    const response = await request(app.getHttpServer())
      .patch(`/equipe/${equipe.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: 'Equipe CNC patch outra região alterada',
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaPropria.id,
        pessoas: [{ id: pessoaPropria.id }],
        paroquias: [paroquiaPropria.id],
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);

    const inalterada = await prisma.equipe.findUniqueOrThrow({
      where: { id: equipe.id },
    });
    expect(inalterada.descricao).toBe(`Equipe CNC patch outra região ${sufixo}`);
    const vinculos = await prisma.equipeParoquia.findMany({
      where: { equipeId: equipe.id },
      select: { paroquiaId: true },
    });
    expect(vinculos).toEqual([{ paroquiaId: paroquiaExterna.id }]);
  });

  it('/equipe/:id (PATCH) - 403 | SECRETARIA_CNC não vincula paróquia de outra região', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const equipe = await prisma.equipe.create({
      data: {
        descricao: `Equipe CNC patch paróquia externa ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    equipesTeste.push(equipe.id);
    await prisma.equipeParoquia.create({
      data: { equipeId: equipe.id, paroquiaId: paroquiaPropria.id },
    });

    const response = await request(app.getHttpServer())
      .patch(`/equipe/${equipe.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: equipe.descricao,
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaPropria.id,
        pessoas: [{ id: pessoaPropria.id }],
        paroquias: [paroquiaExterna.id],
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);

    const vinculos = await prisma.equipeParoquia.findMany({
      where: { equipeId: equipe.id },
      select: { paroquiaId: true },
    });
    expect(vinculos).toEqual([{ paroquiaId: paroquiaPropria.id }]);
  });

  it('/equipe/:id (PATCH) - 200 | SECRETARIA_CNC substitui as paróquias atendidas', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const outraParoquiaPropria = await prisma.paroquia.findFirstOrThrow({
      where: {
        setor: { regiao: { usuarioRegioes: { some: { userId: cncUserId } } } },
        id: { not: paroquiaPropria.id },
      },
    });
    const equipe = await prisma.equipe.create({
      data: {
        descricao: `Equipe CNC patch substituir ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    equipesTeste.push(equipe.id);
    await prisma.equipeParoquia.create({
      data: { equipeId: equipe.id, paroquiaId: paroquiaPropria.id },
    });

    const response = await request(app.getHttpServer())
      .patch(`/equipe/${equipe.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: equipe.descricao,
        tipoEquipeId: tipoEquipe.id,
        responsavelId: pessoaPropria.id,
        pessoas: [{ id: pessoaPropria.id }],
        paroquias: [outraParoquiaPropria.id],
      });

    expect(response.status).toBe(200);
    expect(response.body.data.paroquias).toHaveLength(1);
    expect(response.body.data.paroquias[0].id).toBe(outraParoquiaPropria.id);
    expect(response.body.data.responsavelId).toBe(pessoaPropria.id);
    expect(response.body.data.descricao).toContain(
      `Com. ${comunidadePropria.numeroDaComunidade} - Equipe 1`,
    );

    const vinculos = await prisma.equipeParoquia.findMany({
      where: { equipeId: equipe.id },
      select: { paroquiaId: true },
    });
    expect(vinculos).toEqual([{ paroquiaId: outraParoquiaPropria.id }]);
  });

  it('/equipe/:id (DELETE) - 403 | SECRETARIA_CNC não exclui equipe de outra região', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const equipe = await prisma.equipe.create({
      data: {
        descricao: `Equipe CNC delete outra região ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    equipesTeste.push(equipe.id);
    await prisma.equipeParoquia.create({
      data: { equipeId: equipe.id, paroquiaId: paroquiaExterna.id },
    });

    const response = await request(app.getHttpServer())
      .delete(`/equipe/${equipe.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);

    const aindaExiste = await prisma.equipe.findUnique({
      where: { id: equipe.id },
    });
    expect(aindaExiste).not.toBeNull();
  });

  it('/equipe/:id (DELETE) - 200 | SECRETARIA_CNC exclui equipe e seus vínculos', async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const equipe = await prisma.equipe.create({
      data: {
        descricao: `Equipe delete CNC ${sufixo}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    equipesTeste.push(equipe.id);
    await prisma.equipePessoa.create({
      data: { equipeId: equipe.id, pessoaId: pessoaPropria.id },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: equipe.id, paroquiaId: paroquiaPropria.id },
    });

    const response = await request(app.getHttpServer())
      .delete(`/equipe/${equipe.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(200);

    const vinculos = await prisma.equipePessoa.count({
      where: { equipeId: equipe.id },
    });
    expect(vinculos).toBe(0);
    const vinculosParoquia = await prisma.equipeParoquia.count({
      where: { equipeId: equipe.id },
    });
    expect(vinculosParoquia).toBe(0);
  });
});
