import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from '../test-setup.js';
import { PrismaService } from 'src/prisma.service.js';

describe('PessoaVisitanteController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'pessoa-visitante';

  let tokenAdmin = '';
  let tokenCnc = '';
  let tokenParoquia = '';
  let tokenNaoIdentificado = '';
  let cncUserId = '';
  let visitanteId = 0;
  let dioceseId = 0;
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

    const diocese = await prisma.diocese.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    dioceseId = diocese.id;

    const paroquia = await prisma.paroquia.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    paroquiaId = paroquia.id;

    const outraParoquia = await prisma.paroquia.findFirstOrThrow({
      where: { id: { not: paroquiaId } },
      orderBy: { id: 'asc' },
    });
    outraParoquiaId = outraParoquia.id;

    const fixture = await prisma.pessoaVisitante.create({
      data: {
        nome: `Padre Fixture ${Date.now()}`,
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        paroquiaId,
        cadastradoPorId: cncUserId,
        atualizadoPorId: cncUserId,
      },
    });
    visitanteId = fixture.id;
  });

  afterAll(async () => {
    await prisma.pessoaVisitante.deleteMany();
    await app.close();
  });

  it(`/${principal} (POST) - 401 | nao pode criar sem autenticacao`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .send({
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
      });

    expect(response.status).toBe(401);
  });

  it(`/${principal} (POST) - 403 | SECRETARIA_PAROQUIA nao pode criar`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
      });

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Forbidden');
  });

  it(`/${principal} (POST) - 403 | NAO_IDENTIFICADO nao pode criar`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenNaoIdentificado}`)
      .send({
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
      });

    expect(response.status).toBe(403);
  });

  it(`/${principal} (POST) - 400 | payload sem nome`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ descricao: 'Diocese de São Paulo', tipo: 'PADRE' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Bad Request');
  });

  it(`/${principal} (POST) - 400 | tipo fora do enum`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PAPA',
      });

    expect(response.status).toBe(400);
  });

  it(`/${principal} (POST) - 400 | PADRE sem paroquia`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Padre João',
        descricao: 'Paróquia de Franca',
        tipo: 'PADRE',
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "O campo 'paroquiaId' é obrigatório para pessoa visitante do tipo PADRE.",
    );
  });

  it(`/${principal} (POST) - 400 | BISPO sem diocese`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Dom Pedro',
        descricao: 'Arquidiocese de São Paulo',
        tipo: 'BISPO',
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "O campo 'dioceseId' é obrigatório para pessoa visitante do tipo BISPO.",
    );
  });

  it(`/${principal} (POST) - 400 | BISPO com paroquia`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Dom Pedro',
        descricao: 'Arquidiocese de São Paulo',
        tipo: 'BISPO',
        dioceseId,
        paroquiaId,
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "O campo 'paroquiaId' não é permitido para pessoa visitante do tipo BISPO.",
    );
  });

  it(`/${principal} (POST) - 400 | PADRE com diocese`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Padre João',
        descricao: 'Paróquia de Franca',
        tipo: 'PADRE',
        dioceseId,
        paroquiaId,
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "O campo 'dioceseId' não é permitido para pessoa visitante do tipo PADRE.",
    );
  });

  it(`/${principal} (POST) - 404 | diocese inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Dom Pedro',
        descricao: 'Arquidiocese de São Paulo',
        tipo: 'BISPO',
        dioceseId: 999999,
      });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "O registro de 'Diocese' não foi encontrado.",
    );
  });

  it(`/${principal} (POST) - 404 | paroquia inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: 'Padre João',
        descricao: 'Paróquia de Franca',
        tipo: 'PADRE',
        paroquiaId: 999999,
      });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "O registro de 'Paroquia' não foi encontrado.",
    );
  });

  it(`/${principal} (POST) - 201 | SECRETARIA_CNC cria sem vinculo regional`, async () => {
    const nome = `Padre João ${Date.now()}`;
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        nome: `  ${nome}  `,
        descricao: '  Diocese de São Paulo  ',
        tipo: 'PADRE',
        paroquiaId,
        cadastradoPorId: 'usuario-forjado',
        atualizadoPorId: 'usuario-forjado',
      });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data).toHaveProperty('nome', nome);
    expect(response.body.data).toHaveProperty(
      'descricao',
      'Diocese de São Paulo',
    );
    expect(response.body.data).toHaveProperty('tipo', 'PADRE');
    expect(response.body.data).toHaveProperty('ativo', true);
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({
        id: paroquiaId,
        diocese: expect.objectContaining({ id: expect.any(Number) }),
        endereco: expect.objectContaining({ id: expect.any(Number) }),
        setor: expect.objectContaining({ id: expect.any(Number) }),
      }),
    );
    expect(response.body.data).not.toHaveProperty('diocese');
    expect(response.body.data).not.toHaveProperty('dioceseId');
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('origem');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');

    const persistido = await prisma.pessoaVisitante.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(persistido.cadastradoPorId).toBe(cncUserId);
    expect(persistido.atualizadoPorId).toBe(cncUserId);
    expect(persistido.paroquiaId).toBe(paroquiaId);
    expect(persistido.dioceseId).toBeNull();
  });

  it(`/${principal} (POST) - 201 | ADMIN cria`, async () => {
    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        nome: `Dom Pedro ${Date.now()}`,
        descricao: 'Diocese de Campinas',
        tipo: 'BISPO',
        dioceseId,
      });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('tipo', 'BISPO');
    expect(response.body.data.diocese).toEqual(
      expect.objectContaining({
        id: dioceseId,
        tipoDiocese: expect.objectContaining({ id: expect.any(Number) }),
        endereco: expect.objectContaining({ id: expect.any(Number) }),
      }),
    );
    expect(response.body.data).not.toHaveProperty('paroquia');
    expect(response.body.data).not.toHaveProperty('dioceseId');
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('origem');
  });

  it(`/${principal}/:id (GET) - 401 | nao pode ler sem autenticacao`, async () => {
    const response = await request(app.getHttpServer()).get(
      `/${principal}/${visitanteId}`,
    );

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (GET) - 403 | NAO_IDENTIFICADO nao pode ler`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenNaoIdentificado}`);

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (GET) - 200 | SECRETARIA_PAROQUIA le`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('id', visitanteId);
    expect(response.body.data).toHaveProperty('nome');
    expect(response.body.data).toHaveProperty('descricao');
    expect(response.body.data).toHaveProperty('tipo');
    expect(response.body.data).toHaveProperty('ativo', true);
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({ id: paroquiaId }),
    );
    expect(response.body.data).not.toHaveProperty('diocese');
    expect(response.body.data).not.toHaveProperty('dioceseId');
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('origem');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');
  });

  it(`/${principal}/:id (GET) - 404 | registro inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/999999`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "O registro de 'Pessoa Visitante' não foi encontrado.",
    );
  });

  it(`/${principal}/:id (PATCH) - 401 | nao pode atualizar sem autenticacao`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .send({ descricao: 'Paróquia de Campinas' });

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_PAROQUIA nao pode atualizar`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`)
      .send({ descricao: 'Paróquia de Campinas' });

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (PATCH) - 400 | tipo invalido`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ tipo: 'PAPA' });

    expect(response.status).toBe(400);
  });

  it(`/${principal}/:id (PATCH) - 200 | atualizacao parcial registra autoria`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({
        descricao: 'Paróquia de Campinas',
        ativo: false,
        cadastradoPorId: 'usuario-forjado',
        atualizadoPorId: 'usuario-forjado',
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty(
      'descricao',
      'Paróquia de Campinas',
    );
    expect(response.body.data).toHaveProperty('ativo', true);
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({ id: paroquiaId }),
    );
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('dioceseId');
    expect(response.body.data).not.toHaveProperty('origem');
    expect(response.body.data).not.toHaveProperty('cadastradoPorId');
    expect(response.body.data).not.toHaveProperty('atualizadoPorId');

    const persistido = await prisma.pessoaVisitante.findUniqueOrThrow({
      where: { id: visitanteId },
    });
    expect(persistido.descricao).toBe('Paróquia de Campinas');
    expect(persistido.ativo).toBe(true);
    expect(persistido.atualizadoPorId).toBe(cncUserId);
  });

  it(`/${principal}/:id (PATCH) - 200 | atualiza a paroquia do PADRE`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ paroquiaId: outraParoquiaId });

    expect(response.status).toBe(200);
    expect(response.body.data.paroquia).toEqual(
      expect.objectContaining({ id: outraParoquiaId }),
    );
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('dioceseId');

    const persistido = await prisma.pessoaVisitante.findUniqueOrThrow({
      where: { id: visitanteId },
    });
    expect(persistido.paroquiaId).toBe(outraParoquiaId);
    expect(persistido.dioceseId).toBeNull();
  });

  it(`/${principal}/:id (PATCH) - 400 | PADRE com diocese`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ dioceseId });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "O campo 'dioceseId' não é permitido para pessoa visitante do tipo PADRE.",
    );
  });

  it(`/${principal}/:id (PATCH) - 200 | troca PADRE por BISPO`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ tipo: 'BISPO', dioceseId, paroquiaId: null });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('tipo', 'BISPO');
    expect(response.body.data.diocese).toEqual(
      expect.objectContaining({ id: dioceseId }),
    );
    expect(response.body.data).not.toHaveProperty('paroquia');
    expect(response.body.data).not.toHaveProperty('dioceseId');
    expect(response.body.data).not.toHaveProperty('paroquiaId');
    expect(response.body.data).not.toHaveProperty('origem');

    const persistido = await prisma.pessoaVisitante.findUniqueOrThrow({
      where: { id: visitanteId },
    });
    expect(persistido.tipo).toBe('BISPO');
    expect(persistido.dioceseId).toBe(dioceseId);
    expect(persistido.paroquiaId).toBeNull();
  });

  it(`/${principal}/:id (PATCH) - 404 | registro inexistente`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/999999`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .send({ descricao: 'Paróquia de Campinas' });

    expect(response.status).toBe(404);
  });

  it(`/${principal}/:id (DELETE) - 401 | nao pode excluir sem autenticacao`, async () => {
    const response = await request(app.getHttpServer()).delete(
      `/${principal}/${visitanteId}`,
    );

    expect(response.status).toBe(401);
  });

  it(`/${principal}/:id (DELETE) - 403 | SECRETARIA_PAROQUIA nao pode excluir`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenParoquia}`);

    expect(response.status).toBe(403);
  });

  it(`/${principal}/:id (DELETE) - 204 | exclusao logica`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(204);

    const persistido = await prisma.pessoaVisitante.findUniqueOrThrow({
      where: { id: visitanteId },
    });
    expect(persistido.ativo).toBe(false);
  });

  it(`/${principal}/:id (DELETE) - 204 | exclusao repetida e idempotente`, async () => {
    const response = await request(app.getHttpServer())
      .delete(`/${principal}/${visitanteId}`)
      .set('Authorization', `Bearer ${tokenCnc}`);

    expect(response.status).toBe(204);
  });

  it(`/${principal}/:id (GET) - 404 | registro inativo`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}/${visitanteId}`)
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
