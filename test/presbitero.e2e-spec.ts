import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from './test-setup.js';
import { PrismaService } from 'src/prisma.service.js';

describe('PresbiteroController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'presbitero';

  let tokenAdmin = '';
  let tokenCnc = '';
  let tokenParoquia = '';
  let tokenNaoIdentificado = '';
  let cncUserId = '';
  let presbiteroId = 0;
  let paroquiaId = 0;
  let outraParoquiaId = 0;

  const login = async (email: string): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'admin' });

    return response.body.data.access_token;
  };

  beforeAll(async () => {
    app = await setupTestModule();
    prisma = app.get(PrismaService);

    tokenAdmin = await login('admin@admin.com');
    tokenCnc = await login('secretaria-cnc@admin.com');
    tokenParoquia = await login('secretaria@admin.com');
    tokenNaoIdentificado = await login('ronaldinho@admin.com');

    cncUserId = (
      await prisma.user.findUniqueOrThrow({
        where: { email: 'secretaria-cnc@admin.com' },
      })
    ).id;

    const paroquia = await prisma.paroquia.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    paroquiaId = paroquia.id;

    const outraParoquia = await prisma.paroquia.findFirstOrThrow({
      where: { id: { not: paroquiaId } },
      orderBy: { id: 'asc' },
    });
    outraParoquiaId = outraParoquia.id;

    const fixture = await prisma.presbitero.create({
      data: {
        nome: `Padre Fixture ${Date.now()}`,
        funcaoParoquial: 'PAROCO',
        paroquiaId,
        cadastradoPorId: cncUserId,
        atualizadoPorId: cncUserId,
      },
    });
    presbiteroId = fixture.id;
  });

  afterAll(async () => {
    await prisma.presbitero.deleteMany();
    await app.close();
  });

  it(`/${principal} (POST) - 401 | nao pode criar sem autenticacao`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .send({ nome: 'Padre João' });

    expect(response.status).toBe(401);
  });

  it(`/${principal} (POST) - 403 | SECRETARIA_PAROQUIA nao pode criar`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({ nome: 'Padre João' });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
  });

  it(`/${principal} (POST) - 403 | NAO_IDENTIFICADO nao pode criar`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenNaoIdentificado}`)
      .send({ nome: 'Padre João' });

    expect(response.status).toBe(403);
  });

  it(`/${principal} (POST) - 400 | payload sem nome`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ paroquiaId });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Bad Request');
  });

  it(`/${principal} (POST) - 400 | funcao paroquial fora do enum`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Padre João', funcaoParoquial: 'BISPO' });

    expect(response.status).toBe(400);
  });

  it(`/${principal} (POST) - 400 | e-mail invalido`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Padre João', email: 'invalido' });

    expect(response.status).toBe(400);
  });

  it(`/${principal} (POST) - 404 | paroquia inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Padre João', paroquiaId: 999999 });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "O registro de 'Paroquia' não foi encontrado.",
    );
  });

  it(`/${principal} (POST) - 201 | SECRETARIA_CNC cria com paroquia e ignora campos forjados`, async () => {
    const nome = `Padre João ${Date.now()}`;
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: `  ${nome}  `,
        nomeConhecido: '  Pe. João  ',
        funcaoParoquial: 'VIGARIO',
        paroquiaId,
        dioceseId: 1,
        pessoaId: 1,
        cadastradoPorId: 'usuario-forjado',
        atualizadoPorId: 'usuario-forjado',
      });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data).toHaveProperty('nome', nome);
    expect(response.body.data).toHaveProperty('nomeConhecido', 'Pe. João');
    expect(response.body.data).toHaveProperty('funcaoParoquial', 'VIGARIO');
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({
        id: paroquiaId,
        diocese: expect.objectContaining({ id: expect.any(Number) }),
        endereco: expect.objectContaining({ id: expect.any(Number) }),
        setor: expect.objectContaining({ id: expect.any(Number) }),
      }),
    );
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('pessoaId');
    expect(response.body.data).not.toHaveProperty('diocese');
    expect(response.body.data).not.toHaveProperty('origem');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');

    const persistido = await prisma.presbitero.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(persistido.cadastradoPorId).toBe(cncUserId);
    expect(persistido.atualizadoPorId).toBe(cncUserId);
    expect(persistido.paroquiaId).toBe(paroquiaId);
    expect(persistido.pessoaId).toBeNull();
  });

  it(`/${principal} (POST) - 201 | ADMIN cria sem paroquia`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ nome: `Padre João ${Date.now()}` });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data).not.toHaveProperty('paroquia');
    expect(response.body.data).not.toHaveProperty('paroquiaId');
  });

  it(`/${principal}/:id (GET) - 401 | nao pode ler sem autenticacao`, async () => {
    const response = await request(app.getHttpServer()).get(
      `/${principal}/${presbiteroId}`,
    );

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (GET) - 403 | NAO_IDENTIFICADO nao pode ler`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenNaoIdentificado}`);

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (GET) - 200 | SECRETARIA_PAROQUIA le`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('id', presbiteroId);
    expect(response.body.data).toHaveProperty('nome');
    expect(response.body.data).toHaveProperty('funcaoParoquial', 'PAROCO');
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({ id: paroquiaId }),
    );
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('pessoaId');
    expect(response.body.data).not.toHaveProperty('origem');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');
  });

  it(`/${principal}/:id (GET) - 406 | id nao numerico`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/abc`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(406);
  });

  it(`/${principal}/:id (GET) - 404 | registro inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/999999`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "O registro de 'Presbítero' não foi encontrado.",
    );
  });

  it(`/${principal}/:id (PATCH) - 401 | nao pode atualizar sem autenticacao`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${presbiteroId}`)
      .send({ observacao: 'Nova' });

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_PAROQUIA nao pode atualizar`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({ observacao: 'Nova' });

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (PATCH) - 400 | enum invalido`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ funcaoParoquial: 'BISPO' });

    expect(response.status).toBe(400);
  });

  it(`/${principal}/:id (PATCH) - 200 | atualizacao parcial registra autoria`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        observacao: '  Nova observação  ',
        pessoaId: 1,
        dioceseId: 1,
        cadastradoPorId: 'usuario-forjado',
        atualizadoPorId: 'usuario-forjado',
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty(
      'observacao',
      'Nova observação',
    );
    expect(response.body.data).not.toHaveProperty('pessoaId');
    expect(response.body.data).not.toHaveProperty('diocese');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');

    const persistido = await prisma.presbitero.findUniqueOrThrow({
      where: { id: presbiteroId },
    });
    expect(persistido.observacao).toBe('Nova observação');
    expect(persistido.atualizadoPorId).toBe(cncUserId);
    expect(persistido.pessoaId).toBeNull();
  });

  it(`/${principal}/:id (PATCH) - 200 | atualiza a paroquia de trabalho`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ paroquiaId: outraParoquiaId });

    expect(response.status).toBe(200);
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({ id: outraParoquiaId }),
    );
    expect(response.body.data).not.toHaveProperty('paroquiaId');

    const persistido = await prisma.presbitero.findUniqueOrThrow({
      where: { id: presbiteroId },
    });
    expect(persistido.paroquiaId).toBe(outraParoquiaId);
  });

  it(`/${principal}/:id (PATCH) - 200 | limpa a paroquia com null`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ paroquiaId: null });

    expect(response.status).toBe(200);
    expect(response.body.data).not.toHaveProperty('paroquia');

    const persistido = await prisma.presbitero.findUniqueOrThrow({
      where: { id: presbiteroId },
    });
    expect(persistido.paroquiaId).toBeNull();
  });

  it(`/${principal}/:id (PATCH) - 404 | registro inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/999999`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ observacao: 'Nova' });

    expect(response.status).toBe(404);
  });

  it(`/${principal}/:id (DELETE) - 401 | nao pode excluir sem autenticacao`, async () => {
    const response = await request(app.getHttpServer()).delete(
      `/${principal}/${presbiteroId}`,
    );

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (DELETE) - 403 | SECRETARIA_PAROQUIA nao pode excluir`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 204 | exclusao fisica`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(204);

    const persistido = await prisma.presbitero.findUnique({
      where: { id: presbiteroId },
    });
    expect(persistido).toBeNull();
  });

  it(`/${principal}/:id (DELETE) - 404 | exclusao repetida`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${presbiteroId}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(404);
  });

  it(`/${principal}/:id (DELETE) - 404 | registro inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/999999`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(404);
  });
});