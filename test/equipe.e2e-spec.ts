import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from './test-setup.js';
import { PrismaService } from 'src/prisma.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';
import {
  mockSaoPedroPessoaService,
  mockSaoPedroContatoService,
} from './mocks/sao-pedro-api-mock.js';

describe('EquipeController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'equipe';
  const sufixo = Date.now();

  let tokenAdmin = '';
  let adminUserId = '';

  let tipoEquipeId = 0;
  let tipoEquipeAlternativoId = 0;
  let paroquia: { id: number; descricao: string };
  let comunidade: { id: number; numeroDaComunidade: number };

  let responsavel: { id: number; externalId: string; nome: string };
  let responsavelSemComunidade: { id: number; externalId: string };
  let responsavelNomeLongo: { id: number; externalId: string };

  const pessoasTeste: number[] = [];
  const equipesTeste: number[] = [];
  const externalPessoas = new Map<
    string,
    ReturnType<typeof externalPessoaMock>
  >();
  let sequenciaPessoa = 0;

  const externalPessoaMock = (
    externalId: string,
    nome: string,
  ) => ({
    id: 1,
    externalId,
    nome,
    cpf: '12345678901',
    estadoCivil: 'SOLTEIRO',
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
    escolaridade: 'ANALFABETO',
    nacionalidade: 'brasileira',
    sexo: 'MASCULINO',
    conhecidoPor: nome,
    foto: null,
    ativo: true,
    dataNascimento: new Date('1990-01-01'),
  });

  const criarPessoaTeste = async (nome: string) => {
    const externalId = `equipe-responsavel-${sufixo}-${++sequenciaPessoa}`;
    externalPessoas.set(externalId, externalPessoaMock(externalId, nome));
    const pessoa = await prisma.pessoa.create({
      data: { externalId, situacaoReligiosaId: 1 },
    });
    pessoasTeste.push(pessoa.id);
    return { id: pessoa.id, externalId, nome };
  };

  const vincularComunidadeAtiva = async (pessoaId: number) => {
    await prisma.comunidadePessoa.create({
      data: {
        pessoaId,
        comunidadeId: comunidade.id,
        dataEntrada: new Date(),
      },
    });
  };

  const descricaoEsperada = (
    numeroEquipeNaComunidade: number,
    nomeResponsavel = responsavel.nome,
  ) =>
    `${paroquia.descricao} - Com. ${comunidade.numeroDaComunidade} - Equipe ${numeroEquipeNaComunidade} - (Responsável: ${nomeResponsavel})`;

  const criarEquipeLegada = async (
    rotulo: string,
    opcoes: { tipoEquipeId?: number; paroquiaId?: number } = {},
  ) => {
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe legada e2e ${rotulo} ${sufixo}`.slice(0, 200),
        tipoEquipeId: opcoes.tipoEquipeId ?? tipoEquipeId,
      },
    });
    equipesTeste.push(criada.id);

    if (opcoes.paroquiaId) {
      await prisma.equipeParoquia.create({
        data: { equipeId: criada.id, paroquiaId: opcoes.paroquiaId },
      });
    }

    return criada;
  };

  const payloadBase = () => ({
    tipoEquipeId,
    responsavelId: responsavel.id,
    pessoas: [{ id: responsavel.id }],
    paroquias: [paroquia.id],
  });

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

    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin@admin.com' },
    });
    adminUserId = admin.id;
    tokenAdmin = await login('admin@admin.com');

    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    tipoEquipeId = tipoEquipe.id;

    const tipoEquipeAlternativo = await prisma.tipoEquipe.findFirstOrThrow({
      where: { id: { not: tipoEquipeId } },
    });
    tipoEquipeAlternativoId = tipoEquipeAlternativo.id;

    paroquia = await prisma.paroquia.findFirstOrThrow({
      where: { comunidades: { some: {} } },
      select: { id: true, descricao: true },
    });
    comunidade = await prisma.comunidade.findFirstOrThrow({
      where: { paroquiaId: paroquia.id },
      select: { id: true, numeroDaComunidade: true },
    });

    responsavel = await criarPessoaTeste('Responsável E2E');
    await vincularComunidadeAtiva(responsavel.id);

    responsavelSemComunidade = await criarPessoaTeste(
      'Responsável sem comunidade E2E',
    );

    responsavelNomeLongo = await criarPessoaTeste('R'.repeat(250));
    await vincularComunidadeAtiva(responsavelNomeLongo.id);

    vi.spyOn(
      mockSaoPedroPessoaService,
      'findExternalPessoaByUuid',
    ).mockImplementation((uuid: string) =>
      Promise.resolve(externalPessoas.get(uuid)),
    );
    vi.spyOn(
      mockSaoPedroContatoService,
      'findExternalContatos',
    ).mockResolvedValue([] as never);
  });

  const login = async (email: string): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'admin' });

    return response.body.data.access_token;
  };

  afterAll(async () => {
    if (equipesTeste.length) {
      await prisma.comunidade.updateMany({
        where: { equipeId: { in: equipesTeste } },
        data: { equipeId: null },
      });
      await prisma.equipePessoa.deleteMany({
        where: { equipeId: { in: equipesTeste } },
      });
      await prisma.equipeParoquia.deleteMany({
        where: { equipeId: { in: equipesTeste } },
      });
      await prisma.equipe.deleteMany({ where: { id: { in: equipesTeste } } });
    }

    if (pessoasTeste.length) {
      await prisma.comunidadePessoa.deleteMany({
        where: { pessoaId: { in: pessoasTeste } },
      });
      await prisma.pessoa.deleteMany({ where: { id: { in: pessoasTeste } } });
    }

    await app.close();
  });

  it(`/${principal} (POST) - 401 | nao pode criar equipe sem autenticacao`, () => {
    return request(app.getHttpServer())
      .post(`/${principal}`)
      .send({ tipoEquipeId, ...payloadBase() })
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
      });
  });

  it(`/${principal} (POST) - 400 | não cria equipe sem o campo paroquias`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        tipoEquipeId,
        responsavelId: responsavel.id,
        pessoas: [{ id: responsavel.id }],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com paroquias vazio`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...payloadBase(), paroquias: [] });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com paroquia de id inválido`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...payloadBase(), paroquias: [0] });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com paroquia repetida`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...payloadBase(), paroquias: [paroquia.id, paroquia.id] });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe sem responsável`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        tipoEquipeId,
        pessoas: [{ id: responsavel.id }],
        paroquias: [paroquia.id],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com número da equipe zero`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...payloadBase(), numeroEquipeNaComunidade: 0 });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com número da equipe negativo`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...payloadBase(), numeroEquipeNaComunidade: -1 });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 404 | responsável inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        ...payloadBase(),
        responsavelId: 999999999,
        pessoas: [{ id: 999999999 }],
      });

    expect(response.status).toBe(404);
  });

  it(`/${principal} (POST) - 400 | responsável não pertence à lista de pessoas`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...payloadBase(), pessoas: [] });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | responsável sem comunidade ativa`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        ...payloadBase(),
        responsavelId: responsavelSemComunidade.id,
        pessoas: [{ id: responsavelSemComunidade.id }],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | descrição gerada acima de 200 caracteres`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        ...payloadBase(),
        responsavelId: responsavelNomeLongo.id,
        pessoas: [{ id: responsavelNomeLongo.id }],
        numeroEquipeNaComunidade: 1,
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 201 | cria equipe com responsável, default 1 e descrição gerada`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        ...payloadBase(),
        descricao: 'DESCRIÇÃO ENVIADA PELO CLIENTE',
      });

    equipesTeste.push(response.body.data.id);

    expect(response.status).toBe(201);
    expect(response.body.data.numeroEquipeNaComunidade).toBe(1);
    expect(response.body.data.responsavelId).toBe(responsavel.id);
    expect(response.body.data.descricao).toBe(descricaoEsperada(1));
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');
    expect(response.body.data.paroquias).toHaveLength(1);
    expect(response.body.data.paroquias[0].id).toBe(paroquia.id);

    const criada = await prisma.equipe.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(criada.cadastradoPorId).toBe(adminUserId);
    expect(criada.atualizadoPorId).toBe(adminUserId);
    expect(criada.responsavelId).toBe(responsavel.id);
    expect(criada.numeroEquipeNaComunidade).toBe(1);
    expect(criada.descricao).toBe(descricaoEsperada(1));

    const vinculo = await prisma.equipePessoa.findFirstOrThrow({
      where: { equipeId: criada.id, pessoaId: responsavel.id },
    });
    expect(vinculo.observacao).toBe(`Equipe/Pessoa de: ${descricaoEsperada(1)}`);
    expect(vinculo.cadastradoPorId).toBe(adminUserId);
    expect(vinculo.atualizadoPorId).toBe(adminUserId);

    const vinculoParoquia = await prisma.equipeParoquia.findFirstOrThrow({
      where: { equipeId: criada.id, paroquiaId: paroquia.id },
    });
    expect(vinculoParoquia.cadastradoPorId).toBe(adminUserId);
    expect(vinculoParoquia.atualizadoPorId).toBe(adminUserId);
  });

  it(`/${principal} (POST) - 201 | usa o número da equipe informado`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        ...payloadBase(),
        numeroEquipeNaComunidade: 3,
      });

    equipesTeste.push(response.body.data.id);

    expect(response.status).toBe(201);
    expect(response.body.data.numeroEquipeNaComunidade).toBe(3);
    expect(response.body.data.descricao).toBe(descricaoEsperada(3));
  });

  it(`/${principal}/:id (PATCH) - 200 | recalcula a descrição e registra o usuário autenticado`, async () => {
    const criada = await criarEquipeLegada('update');
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        ...payloadBase(),
        numeroEquipeNaComunidade: 4,
        descricao: 'DESCRIÇÃO IGNORADA',
      });

    expect(response.status).toBe(200);
    expect(response.body.data.numeroEquipeNaComunidade).toBe(4);
    expect(response.body.data.responsavelId).toBe(responsavel.id);
    expect(response.body.data.descricao).toBe(descricaoEsperada(4));
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');
    expect(response.body.data.paroquias).toHaveLength(1);

    const atualizada = await prisma.equipe.findUniqueOrThrow({
      where: { id: criada.id },
    });
    expect(atualizada.atualizadoPorId).toBe(adminUserId);
    expect(atualizada.descricao).toBe(descricaoEsperada(4));
    expect(atualizada.responsavelId).toBe(responsavel.id);
    expect(atualizada.numeroEquipeNaComunidade).toBe(4);
  });

  it(`/${principal}/:id (PATCH) - 400 | não edita equipe legada sem responsável`, async () => {
    const criada = await criarEquipeLegada('sem responsavel');

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        tipoEquipeId,
        pessoas: [],
        paroquias: [paroquia.id],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal}/:id (PATCH) - 400 | não edita equipe sem o campo paroquias`, async () => {
    const criada = await criarEquipeLegada('patch sem paroquias');

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        tipoEquipeId,
        responsavelId: responsavel.id,
        pessoas: [{ id: responsavel.id }],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (GET) - 200 | lista equipes com responsável, número e descrição`, async () => {
    const criada = await criarEquipeLegada('listagem');

    const response = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    const equipe = response.body.data.find(
      (item: { id: number }) => item.id === criada.id,
    );
    expect(equipe).toHaveProperty('numeroEquipeNaComunidade', 1);
    expect(equipe).toHaveProperty('responsavelId', null);
    expect(equipe).toHaveProperty('descricao', criada.descricao);
    expect(equipe).not.toHaveProperty('cadastradoPorId');
  });

  it(`/${principal} (GET) - 200 | filtra equipes pela paróquia atendida`, async () => {
    const comParoquia = await criarEquipeLegada('filtro paroquia com', {
      paroquiaId: paroquia.id,
    });
    const semParoquia = await criarEquipeLegada('filtro paroquia sem');

    const response = await request(app.getHttpServer())
      .get(`/${principal}`)
      .query({ paroquiaId: paroquia.id })
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    const ids = response.body.data.map((item: { id: number }) => item.id);
    expect(ids).toContain(comParoquia.id);
    expect(ids).not.toContain(semParoquia.id);

    const equipe = response.body.data.find(
      (item: { id: number }) => item.id === comParoquia.id,
    );
    expect(equipe.paroquias.map((item: { id: number }) => item.id)).toContain(
      paroquia.id,
    );
  });

  it(`/${principal} (GET) - 200 | filtra equipes pelo tipo de equipe`, async () => {
    const doTipo = await criarEquipeLegada('filtro tipo alvo', {
      paroquiaId: paroquia.id,
    });
    const outroTipo = await criarEquipeLegada('filtro tipo outro', {
      tipoEquipeId: tipoEquipeAlternativoId,
      paroquiaId: paroquia.id,
    });

    const response = await request(app.getHttpServer())
      .get(`/${principal}`)
      .query({ tipoEquipeId })
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    const ids = response.body.data.map((item: { id: number }) => item.id);
    expect(ids).toContain(doTipo.id);
    expect(ids).not.toContain(outroTipo.id);
    expect(
      response.body.data.every(
        (item: { tipoEquipe: { id: number } }) =>
          item.tipoEquipe.id === tipoEquipeId,
      ),
    ).toBe(true);
  });

  it(`/${principal} (GET) - 200 | combina os filtros de paróquia e tipo de equipe`, async () => {
    const alvo = await criarEquipeLegada('filtro combinado alvo', {
      paroquiaId: paroquia.id,
    });
    const outroTipo = await criarEquipeLegada('filtro combinado outro tipo', {
      tipoEquipeId: tipoEquipeAlternativoId,
      paroquiaId: paroquia.id,
    });
    const semVinculo = await criarEquipeLegada('filtro combinado sem vinculo');

    const response = await request(app.getHttpServer())
      .get(`/${principal}`)
      .query({ paroquiaId: paroquia.id, tipoEquipeId })
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    const ids = response.body.data.map((item: { id: number }) => item.id);
    expect(ids).toContain(alvo.id);
    expect(ids).not.toContain(outroTipo.id);
    expect(ids).not.toContain(semVinculo.id);
  });

  it(`/${principal} (GET) - 200 | filtro sem correspondência retorna lista vazia`, async () => {
    const porParoquia = await request(app.getHttpServer())
      .get(`/${principal}`)
      .query({ paroquiaId: 999999999 })
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(porParoquia.status).toBe(200);
    expect(porParoquia.body.data).toEqual([]);

    const porTipo = await request(app.getHttpServer())
      .get(`/${principal}`)
      .query({ tipoEquipeId: 999999999 })
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(porTipo.status).toBe(200);
    expect(porTipo.body.data).toEqual([]);
  });

  it(`/${principal} (GET) - 400 | rejeita filtros inválidos`, async () => {
    const filtrosInvalidos = [
      { paroquiaId: 0 },
      { paroquiaId: -1 },
      { paroquiaId: 'abc' },
      { tipoEquipeId: 0 },
      { tipoEquipeId: -1 },
      { tipoEquipeId: 'abc' },
    ];

    for (const filtro of filtrosInvalidos) {
      const response = await request(app.getHttpServer())
        .get(`/${principal}`)
        .query(filtro)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(response.status).toBe(400);
      expect(response.body.statusCode).toBe(400);
    }
  });

  it(`/${principal} (GET) - 200 | SECRETARIA_PAROQUIA mantém a leitura com filtros`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');
    const criada = await criarEquipeLegada('filtro secretaria paroquia', {
      paroquiaId: paroquia.id,
    });

    const response = await request(app.getHttpServer())
      .get(`/${principal}`)
      .query({ paroquiaId: paroquia.id, tipoEquipeId })
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(200);
    expect(
      response.body.data.map((item: { id: number }) => item.id),
    ).toContain(criada.id);
  });

  it(`/${principal}/:id (GET) - 200 | detalhe retorna as paróquias e os novos campos`, async () => {
    const criada = await criarEquipeLegada('detalhe');
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .get(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    expect(response.body.data.paroquias).toHaveLength(1);
    expect(response.body.data.paroquias[0].id).toBe(paroquia.id);
    expect(response.body.data.numeroEquipeNaComunidade).toBe(1);
    expect(response.body.data.responsavelId).toBeNull();
  });

  it(`/${principal} (POST) - 403 | SECRETARIA_PAROQUIA não cria equipe`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send(payloadBase());

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_PAROQUIA não edita equipe`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');
    const criada = await criarEquipeLegada('paroquia patch');

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send(payloadBase());

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 403 | SECRETARIA_PAROQUIA não exclui equipe`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');
    const criada = await criarEquipeLegada('paroquia delete');

    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 200 | ADMIN remove equipe e seus vínculos`, async () => {
    const criada = await criarEquipeLegada('delete');
    await prisma.equipePessoa.create({
      data: { equipeId: criada.id, pessoaId: responsavel.id },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);

    const vinculos = await prisma.equipePessoa.count({
      where: { equipeId: criada.id },
    });
    expect(vinculos).toBe(0);
    const vinculosParoquia = await prisma.equipeParoquia.count({
      where: { equipeId: criada.id },
    });
    expect(vinculosParoquia).toBe(0);
    const removida = await prisma.equipe.findUnique({
      where: { id: criada.id },
    });
    expect(removida).toBeNull();
  });

  it(`/${principal}/:id (DELETE) - 404 | equipe inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/999999999`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(404);
  });

  it(`/${principal}/:id (DELETE) - 409 | não exclui equipe vinculada a comunidade e preserva vínculos`, async () => {
    const criada = await criarEquipeLegada('vinculada comunidade');
    await prisma.equipePessoa.create({
      data: { equipeId: criada.id, pessoaId: responsavel.id },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });
    await prisma.comunidade.update({
      where: { id: comunidade.id },
      data: { equipeId: criada.id },
    });

    try {
      const response = await request(app.getHttpServer())
        .delete(`/${principal}/${criada.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(response.status).toBe(409);
      expect(response.body.error).toBe('Conflict');
      expect(response.body.statusCode).toBe(409);
      expect(response.body.message).toBe(
        'Não é possível excluir a equipe: existem comunidades vinculadas.',
      );

      const equipe = await prisma.equipe.findUnique({
        where: { id: criada.id },
      });
      expect(equipe).not.toBeNull();
      expect(
        await prisma.equipePessoa.count({ where: { equipeId: criada.id } }),
      ).toBe(1);
      expect(
        await prisma.equipeParoquia.count({ where: { equipeId: criada.id } }),
      ).toBe(1);
      const comunidadeAtual = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidade.id },
      });
      expect(comunidadeAtual.equipeId).toBe(criada.id);
    } finally {
      await prisma.comunidade.update({
        where: { id: comunidade.id },
        data: { equipeId: null },
      });
    }
  });

  it(`/${principal}/:id (DELETE) - 200 | após limpar equipeId da comunidade a equipe pode ser excluída`, async () => {
    const criada = await criarEquipeLegada('desvinculada comunidade');
    await prisma.comunidade.update({
      where: { id: comunidade.id },
      data: { equipeId: criada.id },
    });

    const patch = await request(app.getHttpServer())
      .patch(`/comunidade/${comunidade.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ equipeId: null });

    expect(patch.status).toBe(200);
    expect(patch.body.data.equipeQueLevaComunidade).toBeNull();

    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    const removida = await prisma.equipe.findUnique({
      where: { id: criada.id },
    });
    expect(removida).toBeNull();
  });
});
