import { INestApplication } from '@nestjs/common';
import { ParteEtapaEnum } from 'neocatecumenal';
import request from 'supertest';
import { PrismaService } from 'src/prisma.service.js';
import { setupTestModule } from '../test-setup.js';

describe('EtapasController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'etapas';
  const prefixoTeste = 'Etapa e2e ';

  let tokenAdmin = '';
  let tokenSemPermissao = '';
  let adminUserId = '';

  const login = async (email: string): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'admin' });

    return response.body.data.access_token;
  };

  const limparEtapasDeTeste = async () => {
    await prisma.etapa.deleteMany({
      where: { descricao: { startsWith: prefixoTeste } },
    });
  };

  beforeAll(async () => {
    app = await setupTestModule();
    prisma = app.get(PrismaService);

    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin@admin.com' },
    });
    adminUserId = admin.id;
    tokenAdmin = await login('admin@admin.com');
    tokenSemPermissao = await login('ronaldinho@admin.com');

    await limparEtapasDeTeste();
  });

  afterAll(async () => {
    await limparEtapasDeTeste();
    await app.close();
  });

  describe('leitura pública', () => {
    it(`/${principal} (GET) - 200 | retorna as etapas cadastradas sem autenticação`, () => {
      return request(app.getHttpServer())
        .get(`/${principal}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.data).toBeInstanceOf(Array);
          expect(res.body.data).toContainEqual(
            expect.objectContaining({ descricao: 'Pré Catecumenato' }),
          );
        });
    });

    it(`/${principal}/:id (GET) - 200 | retorna a etapa pelo id sem autenticação`, async () => {
      const etapa = await prisma.etapa.create({
        data: {
          descricao: `${prefixoTeste}leitura`,
          parteEtapa: ParteEtapaEnum.CATECUMENATO,
        },
      });

      return request(app.getHttpServer())
        .get(`/${principal}/${etapa.id}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.data).toEqual(
            expect.objectContaining({
              id: etapa.id,
              descricao: `${prefixoTeste}leitura`,
              parteEtapa: ParteEtapaEnum.CATECUMENATO,
            }),
          );
        });
    });

    it(`/${principal}/:id (GET) - 404 | etapa inexistente`, () => {
      return request(app.getHttpServer())
        .get(`/${principal}/999999`)
        .expect(404)
        .expect((res) => {
          expect(res.body.statusCode).toBe(404);
          expect(typeof res.body.message).toBe('string');
        });
    });

    it(`/${principal}/:id (GET) - 406 | id não numérico`, () => {
      return request(app.getHttpServer())
        .get(`/${principal}/abc`)
        .expect(406)
        .expect((res) => {
          expect(res.body.statusCode).toBe(406);
        });
    });
  });

  describe('cadastro (POST)', () => {
    it(`/${principal} (POST) - 401 | não pode cadastrar sem autenticação`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .send({
          descricao: `${prefixoTeste}sem token`,
          parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
        })
        .expect(401)
        .expect((res) => {
          expect(res.body.message).toBe('Invalid or missing token');
          expect(res.body.statusCode).toBe(401);
        });
    });

    it(`/${principal} (POST) - 403 | não pode cadastrar sem papel ADMIN`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenSemPermissao}`)
        .send({
          descricao: `${prefixoTeste}sem papel`,
          parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
        })
        .expect(403)
        .expect((res) => {
          expect(res.body.statusCode).toBe(403);
        });
    });

    it(`/${principal} (POST) - 201 | administrador cadastra uma etapa`, async () => {
      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          descricao: `${prefixoTeste}cadastro`,
          parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
        })
        .expect(201);

      expect(response.body.data.id).toBeDefined();
      expect(response.body.data.descricao).toBe(`${prefixoTeste}cadastro`);
      expect(response.body.data.parteEtapa).toBe(
        ParteEtapaEnum.PRE_CATECUMENATO,
      );
      expect(response.body.data).not.toHaveProperty('cadastradoPorId');
      expect(response.body.data).not.toHaveProperty('atualizadoPorId');

      const criado = await prisma.etapa.findUniqueOrThrow({
        where: { id: response.body.data.id },
      });
      expect(criado.cadastradoPorId).toBe(adminUserId);
      expect(criado.atualizadoPorId).toBe(adminUserId);
    });

    it(`/${principal} (POST) - 400 | rejeita cadastro sem descricao`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ parteEtapa: ParteEtapaEnum.CATECUMENATO })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it(`/${principal} (POST) - 400 | rejeita cadastro com descricao vazia`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          descricao: '',
          parteEtapa: ParteEtapaEnum.CATECUMENATO,
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it(`/${principal} (POST) - 400 | rejeita cadastro sem parteEtapa`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ descricao: `${prefixoTeste}sem parte` })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it(`/${principal} (POST) - 400 | rejeita cadastro com parteEtapa fora do enum`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          descricao: `${prefixoTeste}parte inválida`,
          parteEtapa: 'POS_CATECUMENATO',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it(`/${principal} (POST) - 400 | rejeita descricao acima de 50 caracteres`, () => {
      return request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          descricao: 'a'.repeat(51),
          parteEtapa: ParteEtapaEnum.ELEICAO,
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });
  });

  describe('edição (PATCH)', () => {
    const criarEtapa = () =>
      prisma.etapa.create({
        data: {
          descricao: `${prefixoTeste}para editar`,
          parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
        },
      });

    it(`/${principal}/:id (PATCH) - 401 | não pode atualizar sem autenticação`, async () => {
      const etapa = await criarEtapa();

      return request(app.getHttpServer())
        .patch(`/${principal}/${etapa.id}`)
        .send({ parteEtapa: ParteEtapaEnum.ELEICAO })
        .expect(401);
    });

    it(`/${principal}/:id (PATCH) - 403 | não pode atualizar sem papel ADMIN`, async () => {
      const etapa = await criarEtapa();

      return request(app.getHttpServer())
        .patch(`/${principal}/${etapa.id}`)
        .set('Authorization', `Bearer ${tokenSemPermissao}`)
        .send({ parteEtapa: ParteEtapaEnum.ELEICAO })
        .expect(403)
        .expect((res) => {
          expect(res.body.statusCode).toBe(403);
        });
    });

    it(`/${principal}/:id (PATCH) - 200 | administrador atualiza descricao e parteEtapa`, async () => {
      const etapa = await criarEtapa();

      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${etapa.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          descricao: `${prefixoTeste}atualizada`,
          parteEtapa: ParteEtapaEnum.ELEICAO,
        })
        .expect(200);

      expect(response.body.data.id).toBe(etapa.id);
      expect(response.body.data.descricao).toBe(`${prefixoTeste}atualizada`);
      expect(response.body.data.parteEtapa).toBe(ParteEtapaEnum.ELEICAO);
      expect(response.body.data).not.toHaveProperty('cadastradoPorId');
      expect(response.body.data).not.toHaveProperty('atualizadoPorId');

      const atualizado = await prisma.etapa.findUniqueOrThrow({
        where: { id: etapa.id },
      });
      expect(atualizado.atualizadoPorId).toBe(adminUserId);
      expect(atualizado.cadastradoPorId).toBeNull();
    });

    it(`/${principal}/:id (PATCH) - 200 | administrador atualiza apenas parteEtapa mantendo descricao`, async () => {
      const etapa = await criarEtapa();

      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${etapa.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ parteEtapa: ParteEtapaEnum.CATECUMENATO })
        .expect(200);

      expect(response.body.data.descricao).toBe(`${prefixoTeste}para editar`);
      expect(response.body.data.parteEtapa).toBe(
        ParteEtapaEnum.CATECUMENATO,
      );
    });

    it(`/${principal}/:id (PATCH) - 400 | rejeita atualização sem parteEtapa`, async () => {
      const etapa = await criarEtapa();

      return request(app.getHttpServer())
        .patch(`/${principal}/${etapa.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ descricao: `${prefixoTeste}sem parte` })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it(`/${principal}/:id (PATCH) - 400 | rejeita descricao vazia`, async () => {
      const etapa = await criarEtapa();

      return request(app.getHttpServer())
        .patch(`/${principal}/${etapa.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ descricao: '', parteEtapa: ParteEtapaEnum.ELEICAO })
        .expect(400)
        .expect((res) => {
          expect(res.body.statusCode).toBe(400);
        });
    });

    it(`/${principal}/:id (PATCH) - 404 | etapa inexistente`, () => {
      return request(app.getHttpServer())
        .patch(`/${principal}/999999`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ parteEtapa: ParteEtapaEnum.ELEICAO })
        .expect(404)
        .expect((res) => {
          expect(res.body.statusCode).toBe(404);
        });
    });

    it(`/${principal}/:id (PATCH) - 406 | id não numérico mesmo autenticado como ADMIN`, () => {
      return request(app.getHttpServer())
        .patch(`/${principal}/abc`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ parteEtapa: ParteEtapaEnum.ELEICAO })
        .expect(406)
        .expect((res) => {
          expect(res.body.statusCode).toBe(406);
        });
    });
  });

  it(`/${principal}/:id (DELETE) - 404 | rota de exclusão não existe`, async () => {
    const etapa = await prisma.etapa.create({
      data: {
        descricao: `${prefixoTeste}não apagar`,
        parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
      },
    });

    await request(app.getHttpServer())
      .delete(`/${principal}/${etapa.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `Cannot DELETE /${principal}/${etapa.id}`,
        );
        expect(res.body.statusCode).toBe(404);
      });

    const aindaExiste = await prisma.etapa.findUniqueOrThrow({
      where: { id: etapa.id },
    });
    expect(aindaExiste.id).toBe(etapa.id);
  });
});
