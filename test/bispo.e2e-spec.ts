import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from './test-setup.js';
import { PrismaService } from 'src/prisma.service.js';

describe('BispoController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'bispo';

  let tokenAdmin = '';
  let tokenCnc = '';
  let tokenParoquia = '';
  let tokenNaoIdentificado = '';
  let cncUserId = '';
  let bispoId = 0;
  let dioceseId = 0;
  let outraDioceseId = 0;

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

    const diocese = await prisma.diocese.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    dioceseId = diocese.id;

    const outraDiocese = await prisma.diocese.findFirstOrThrow({
      where: { id: { not: dioceseId } },
      orderBy: { id: 'asc' },
    });
    outraDioceseId = outraDiocese.id;

    const fixture = await prisma.bispo.create({
      data: {
        nome: `Dom Fixture ${Date.now()}`,
        tituloEclesial: 'BISPO',
        dioceseId,
        cadastradoPorId: cncUserId,
        atualizadoPorId: cncUserId,
      },
    });
    bispoId = fixture.id;
  });

  afterAll(async () => {
    await prisma.bispo.deleteMany();
    await app.close();
  });

  it(`/${principal} (POST) - 401 | nao pode criar sem autenticacao`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .send({ nome: 'Dom Pedro' });

    expect(response.status).toBe(401);
  });

  it(`/${principal} (POST) - 403 | SECRETARIA_PAROQUIA nao pode criar`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({ nome: 'Dom Pedro' });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
  });

  it(`/${principal} (POST) - 403 | NAO_IDENTIFICADO nao pode criar`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenNaoIdentificado}`)
      .send({ nome: 'Dom Pedro' });

    expect(response.status).toBe(403);
  });

  it(`/${principal} (POST) - 400 | payload sem nome`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ dioceseId });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Bad Request');
  });

  it(`/${principal} (POST) - 400 | titulo eclesial fora do enum`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Dom Pedro', tituloEclesial: 'PAPA' });

    expect(response.status).toBe(400);
  });

  it(`/${principal} (POST) - 400 | e-mail invalido`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Dom Pedro', email: 'invalido' });

    expect(response.status).toBe(400);
  });

  it(`/${principal} (POST) - 404 | diocese inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ nome: 'Dom Pedro', dioceseId: 999999 });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "O registro de 'Diocese' não foi encontrado.",
    );
  });

  it(`/${principal} (POST) - 201 | SECRETARIA_CNC cria com diocese e ignora campos forjados`, async () => {
    const nome = `Dom Pedro ${Date.now()}`;
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: `  ${nome}  `,
        tituloEclesial: 'BISPO',
        funcaoNaDiocese: '  Bispo diocesano  ',
        dioceseId,
        paroquiaId: 1,
        pessoaId: 1,
        cadastradoPorId: 'usuario-forjado',
        atualizadoPorId: 'usuario-forjado',
      });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data).toHaveProperty('nome', nome);
    expect(response.body.data).toHaveProperty('tituloEclesial', 'BISPO');
    expect(response.body.data).toHaveProperty(
      'funcaoNaDiocese',
      'Bispo diocesano',
    );
    expect(response.body.data.diocese).toEqual(
      expect.objectContaining({
        id: dioceseId,
        tipoDiocese: expect.objectContaining({ id: expect.any(Number) }),
        endereco: expect.objectContaining({ id: expect.any(Number) }),
      }),
    );
    expect(response.body.data).not.toHaveProperty('dioceseId');
    expect(response.body.data).not.toHaveProperty('pessoaId');
    expect(response.body.data).not.toHaveProperty('paroquia');
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('origem');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');

    const persistido = await prisma.bispo.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(persistido.cadastradoPorId).toBe(cncUserId);
    expect(persistido.atualizadoPorId).toBe(cncUserId);
    expect(persistido.dioceseId).toBe(dioceseId);
    expect(persistido.pessoaId).toBeNull();
  });

  it(`/${principal} (POST) - 201 | ADMIN cria sem diocese`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ nome: `Dom Pedro ${Date.now()}` });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data).not.toHaveProperty('diocese');
    expect(response.body.data).not.toHaveProperty('dioceseId');
  });

  it(`/${principal}/:id (GET) - 401 | nao pode ler sem autenticacao`, async () => {
    const response = await request(app.getHttpServer()).get(
      `/${principal}/${bispoId}`,
    );

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (GET) - 403 | NAO_IDENTIFICADO nao pode ler`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenNaoIdentificado}`);

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (GET) - 200 | SECRETARIA_PAROQUIA le`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('id', bispoId);
    expect(response.body.data).toHaveProperty('nome');
    expect(response.body.data).toHaveProperty('tituloEclesial', 'BISPO');
    expect(response.body.data.diocese).toEqual(
      expect.objectContaining({ id: dioceseId }),
    );
    expect(response.body.data).not.toHaveProperty('dioceseId');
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
      "O registro de 'Bispo' não foi encontrado.",
    );
  });

  it(`/${principal}/:id (PATCH) - 401 | nao pode atualizar sem autenticacao`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${bispoId}`)
      .send({ observacao: 'Nova' });

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_PAROQUIA nao pode atualizar`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({ observacao: 'Nova' });

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (PATCH) - 400 | enum invalido`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ tipoTelefone: 'FAX' });

    expect(response.status).toBe(400);
  });

  it(`/${principal}/:id (PATCH) - 200 | atualizacao parcial registra autoria`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        observacao: '  Nova observação  ',
        pessoaId: 1,
        paroquiaId: 1,
        cadastradoPorId: 'usuario-forjado',
        atualizadoPorId: 'usuario-forjado',
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty(
      'observacao',
      'Nova observação',
    );
    expect(response.body.data).not.toHaveProperty('pessoaId');
    expect(response.body.data).not.toHaveProperty('paroquia');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');

    const persistido = await prisma.bispo.findUniqueOrThrow({
      where: { id: bispoId },
    });
    expect(persistido.observacao).toBe('Nova observação');
    expect(persistido.atualizadoPorId).toBe(cncUserId);
    expect(persistido.pessoaId).toBeNull();
  });

  it(`/${principal}/:id (PATCH) - 200 | atualiza a diocese`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ dioceseId: outraDioceseId });

    expect(response.status).toBe(200);
    expect(response.body.data.diocese).toEqual(
      expect.objectContaining({ id: outraDioceseId }),
    );
    expect(response.body.data).not.toHaveProperty('dioceseId');

    const persistido = await prisma.bispo.findUniqueOrThrow({
      where: { id: bispoId },
    });
    expect(persistido.dioceseId).toBe(outraDioceseId);
  });

  it(`/${principal}/:id (PATCH) - 200 | limpa a diocese com null`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ dioceseId: null });

    expect(response.status).toBe(200);
    expect(response.body.data).not.toHaveProperty('diocese');

    const persistido = await prisma.bispo.findUniqueOrThrow({
      where: { id: bispoId },
    });
    expect(persistido.dioceseId).toBeNull();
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
      `/${principal}/${bispoId}`,
    );

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (DELETE) - 403 | SECRETARIA_PAROQUIA nao pode excluir`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 204 | exclusao fisica`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${bispoId}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(204);

    const persistido = await prisma.bispo.findUnique({
      where: { id: bispoId },
    });
    expect(persistido).toBeNull();
  });

  it(`/${principal}/:id (DELETE) - 404 | exclusao repetida`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${bispoId}`)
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