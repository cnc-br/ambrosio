import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from './test-setup.js';
import { PrismaService } from 'src/prisma.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { mockSaoPedroPessoaService } from './mocks/sao-pedro-api-mock.js';

describe('EquipeController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'equipe';

  let tokenAdmin = '';
  let adminUserId = '';

  const login = async (email: string): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'admin' });

    return response.body.data.access_token;
  };

  beforeAll(async () => {
    app = await setupTestModule([
      {
        provider: SaoPedroPessoaService,
        value: mockSaoPedroPessoaService,
      },
    ]);
    prisma = app.get(PrismaService);

    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin@admin.com' },
    });
    adminUserId = admin.id;
    tokenAdmin = await login('admin@admin.com');
  });

  afterAll(async () => {
    // Remove as equipes criadas pelos cenários deste arquivo para não deixar
    // resíduo em um banco de desenvolvimento que também é usado pela app.
    const equipesTeste = await prisma.equipe.findMany({
      where: {
        OR: [
          { descricao: { contains: 'e2e' } },
          { descricao: { startsWith: 'Equipe paroquia ' } },
        ],
      },
      select: { id: true },
    });
    if (equipesTeste.length) {
      const ids = equipesTeste.map((e) => e.id);
      await prisma.equipePessoa.deleteMany({
        where: { equipeId: { in: ids } },
      });
      await prisma.equipeParoquia.deleteMany({
        where: { equipeId: { in: ids } },
      });
      await prisma.equipe.deleteMany({ where: { id: { in: ids } } });
    }

    await app.close();
  });

  it(`/${principal} (POST) - 401 | nao pode criar equipe sem autenticacao`, () => {
    return request(app.getHttpServer())
      .post(`/${principal}`)
      .send({ descricao: 'Equipe sem token', tipoEquipeId: 1 })
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
      });
  });

  it(`/${principal} (POST) - 400 | não cria equipe sem o campo paroquias`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: `Equipe sem paroquias e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com paroquias vazio`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: `Equipe paroquias vazio e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
        paroquias: [],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com paroquia de id inválido`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: `Equipe paroquia invalida e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
        paroquias: [0],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 400 | não cria equipe com paroquia repetida`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: `Equipe paroquia repetida e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
        paroquias: [paroquia.id, paroquia.id],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (POST) - 201 | registra o usuário autenticado e não expõe auditoria`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const pessoa = await prisma.pessoa.findFirstOrThrow({ select: { id: true } });
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: `Equipe auditoria e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [{ id: pessoa.id }],
        paroquias: [paroquia.id],
      });

    expect(response.status).toBe(201);
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');
    expect(response.body.data.paroquias).toHaveLength(1);
    expect(response.body.data.paroquias[0].id).toBe(paroquia.id);

    const criada = await prisma.equipe.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(criada.cadastradoPorId).toBe(adminUserId);
    expect(criada.atualizadoPorId).toBe(adminUserId);

    const vinculo = await prisma.equipePessoa.findFirstOrThrow({
      where: { equipeId: criada.id, pessoaId: pessoa.id },
    });
    expect(vinculo.cadastradoPorId).toBe(adminUserId);
    expect(vinculo.atualizadoPorId).toBe(adminUserId);

    const vinculoParoquia =
      await prisma.equipeParoquia.findFirstOrThrow({
        where: { equipeId: criada.id, paroquiaId: paroquia.id },
      });
    expect(vinculoParoquia.cadastradoPorId).toBe(adminUserId);
    expect(vinculoParoquia.atualizadoPorId).toBe(adminUserId);
  });

  it(`/${principal}/:id (PATCH) - 200 | registra o usuário autenticado em atualizadoPorId`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe update e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: `Equipe atualizada e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
        paroquias: [paroquia.id],
      });

    expect(response.status).toBe(200);
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');
    expect(response.body.data.paroquias).toHaveLength(1);

    const atualizada = await prisma.equipe.findUniqueOrThrow({
      where: { id: criada.id },
    });
    expect(atualizada.atualizadoPorId).toBe(adminUserId);
  });

  it(`/${principal}/:id (PATCH) - 400 | não edita equipe sem o campo paroquias`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe patch sem paroquias e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        descricao: 'Equipe editada',
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
      });

    expect(response.status).toBe(400);
    expect(response.body.statusCode).toBe(400);
  });

  it(`/${principal} (GET) - 200 | lista equipes com suas paróquias`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe listagem e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    const equipe = response.body.data.find(
      (item: { id: number }) => item.id === criada.id,
    );
    expect(equipe.paroquias).toHaveLength(1);
    expect(equipe.paroquias[0].id).toBe(paroquia.id);
    expect(equipe).not.toHaveProperty('cadastradoPorId');
  });

  it(`/${principal}/:id (GET) - 200 | detalhe retorna as paróquias`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe detalhe e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: criada.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .get(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);
    expect(response.body.data.paroquias).toHaveLength(1);
    expect(response.body.data.paroquias[0].id).toBe(paroquia.id);
  });

  it(`/${principal} (POST) - 403 | SECRETARIA_PAROQUIA não cria equipe`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({
        descricao: `Equipe paroquia ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
        paroquias: [paroquia.id],
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_PAROQUIA não edita equipe`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe paroquia patch ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({
        descricao: `Equipe paroquia patch atualizada`,
        tipoEquipeId: tipoEquipe.id,
        pessoas: [],
        paroquias: [paroquia.id],
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 403 | SECRETARIA_PAROQUIA não exclui equipe`, async () => {
    const tokenParoquia = await login('secretaria@admin.com');
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const criada = await prisma.equipe.create({
      data: {
        descricao: `Equipe paroquia delete ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });

    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${criada.id}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
    expect(response.body.statusCode).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 200 | ADMIN remove equipe e seus vínculos`, async () => {
    const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
    const pessoa = await prisma.pessoa.findFirstOrThrow({ select: { id: true } });
    const paroquia = await prisma.paroquia.findFirstOrThrow({
      select: { id: true },
    });
    const equipe = await prisma.equipe.create({
      data: {
        descricao: `Equipe delete e2e ${Date.now()}`,
        tipoEquipeId: tipoEquipe.id,
      },
    });
    await prisma.equipePessoa.create({
      data: { equipeId: equipe.id, pessoaId: pessoa.id },
    });
    await prisma.equipeParoquia.create({
      data: { equipeId: equipe.id, paroquiaId: paroquia.id },
    });

    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${equipe.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(200);

    const vinculos = await prisma.equipePessoa.count({
      where: { equipeId: equipe.id },
    });
    expect(vinculos).toBe(0);
    const vinculosParoquia = await prisma.equipeParoquia.count({
      where: { equipeId: equipe.id },
    });
    expect(vinculosParoquia).toBe(0);
    const removida = await prisma.equipe.findUnique({
      where: { id: equipe.id },
    });
    expect(removida).toBeNull();
  });

  it(`/${principal}/:id (DELETE) - 404 | equipe inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/999999999`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(response.status).toBe(404);
  });
});
