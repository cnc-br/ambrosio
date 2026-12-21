import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from './test-setup.js';
import { PrismaService } from 'src/prisma.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { mockSaoPedroPessoaService } from './mocks/sao-pedro-api-mock.js';

const ADMIN_PASSWORD_HASH =
  '$2b$10$.TT7jgY.IqTW/3qg9RXw4.y20H4ROVqfj0TIjBi5l9ks2fb5ueQsC';

describe('ComunidadeController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'comunidade';

  const paroquiaDoUsuario = 1;
  const paroquiaForaDoEscopo = 2;

  let tokenAdmin = '';
  let tokenSemPermissao = '';
  let tokenSecretariaCnc = '';
  let tokenSemParoquia = '';
  let comunidadesDaParoquia = 0;
  let totalDeComunidades = 0;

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

    const semParoquia = await prisma.user.upsert({
      where: { email: 'secretaria-sem-paroquia@admin.com' },
      update: { role: 'SECRETARIA_PAROQUIA', active: true },
      create: {
        email: 'secretaria-sem-paroquia@admin.com',
        password: ADMIN_PASSWORD_HASH,
        role: 'SECRETARIA_PAROQUIA',
        active: true,
      },
    });

    await prisma.usuarioParoquia.deleteMany({
      where: { userId: semParoquia.id },
    });

    comunidadesDaParoquia = await prisma.comunidade.count({
      where: { paroquiaId: paroquiaDoUsuario },
    });
    totalDeComunidades = await prisma.comunidade.count();

    tokenAdmin = await login('admin@admin.com');
    tokenSemPermissao = await login('ronaldinho@admin.com');
    tokenSecretariaCnc = await login('secretaria@admin.com');
    tokenSemParoquia = await login('secretaria-sem-paroquia@admin.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it(`/${principal} (GET) - 401 | nao pode listar comunidades sem autenticacao`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal} (GET) - 403 | nao pode listar comunidades sem permissao`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSemPermissao}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Você não tem permissão para read comunidade',
        );
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal} (GET) - 200 | SECRETARIA_PAROQUIA lista apenas comunidades das suas paroquias`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveLength(comunidadesDaParoquia);
        expect(
          res.body.data.every(
            (comunidade) => comunidade.paroquia.id === paroquiaDoUsuario,
          ),
        ).toBe(true);
      });
  });

  it(`/${principal} (GET) - 200 | SECRETARIA_PAROQUIA sem paroquia lista vazio`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSemParoquia}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveLength(0);
      });
  });

  it(`/${principal} (GET) - 200 | SECRETARIA_PAROQUIA filtra paroquia dentro do escopo`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}?paroquiaId=${paroquiaDoUsuario}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveLength(comunidadesDaParoquia);
        expect(
          res.body.data.every(
            (comunidade) => comunidade.paroquia.id === paroquiaDoUsuario,
          ),
        ).toBe(true);
      });
  });

  it(`/${principal} (GET) - 200 | SECRETARIA_PAROQUIA filtra paroquia fora do escopo e recebe vazio`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}?paroquiaId=${paroquiaForaDoEscopo}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveLength(0);
      });
  });

  it(`/${principal} (GET) - 200 | SECRETARIA_PAROQUIA filtra numero da comunidade dentro do escopo`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}?numeroDaComunidade=1`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0].numeroDaComunidade).toBe(1);
        expect(res.body.data[0].paroquia.id).toBe(paroquiaDoUsuario);
      });
  });

  it(`/${principal} (GET) - 200 | ADMIN lista comunidades de todas as paroquias`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveLength(totalDeComunidades);
      });
  });

  it(`/${principal} (POST) - 201 | SECRETARIA_PAROQUIA cadastra comunidade na propria paroquia`, async () => {
    const numerosUsados = await prisma.comunidade.findMany({
      where: { paroquiaId: paroquiaDoUsuario },
      select: { numeroDaComunidade: true },
    });
    const numeroLivre = Array.from({ length: 30 }, (_, i) => i + 1).find(
      (n) => !numerosUsados.some((c) => c.numeroDaComunidade === n),
    );

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .set('Content-Type', 'application/json')
      .send({
        numeroDaComunidade: numeroLivre,
        quantidadeMembros: 10,
        paroquiaId: paroquiaDoUsuario,
      })
      .expect(201);

    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data.paroquia.id).toBe(paroquiaDoUsuario);
  });

  it(`/${principal} (POST) - 403 | SECRETARIA_PAROQUIA nao cadastra comunidade fora das suas paroquias`, () => {
    return request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .set('Content-Type', 'application/json')
      .send({
        numeroDaComunidade: 20,
        quantidadeMembros: 10,
        paroquiaId: paroquiaForaDoEscopo,
      })
      .expect(403)
      .expect((res) => {
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal} (POST) - 404 | SECRETARIA_PAROQUIA nao cadastra comunidade com paroquia inexistente`, () => {
    return request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .set('Content-Type', 'application/json')
      .send({
        numeroDaComunidade: 21,
        quantidadeMembros: 10,
        paroquiaId: 987654,
      })
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Paroquia' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal}/:id (PATCH) - 200 | SECRETARIA_PAROQUIA atualiza comunidade da propria paroquia`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaDoUsuario },
    });

    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidade.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .set('Content-Type', 'application/json')
      .send({ quantidadeMembros: 25 })
      .expect(200);
  });

  it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_PAROQUIA nao atualiza comunidade fora das suas paroquias`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaForaDoEscopo },
    });

    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidade.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .set('Content-Type', 'application/json')
      .send({ quantidadeMembros: 25 })
      .expect(403)
      .expect((res) => {
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal}/999999 (PATCH) - 404 | nao atualiza comunidade inexistente`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/999999`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .set('Content-Type', 'application/json')
      .send({ quantidadeMembros: 25 })
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Comunidade' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal}/:id (GET) - 200 | retorna carismas no findOne sem quebrar os demais campos`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaDoUsuario },
    });

    expect(comunidade).toBeDefined();

    return request(app.getHttpServer())
      .get(`/${principal}/${comunidade.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toHaveProperty('id', comunidade.id);
        expect(res.body.data).toHaveProperty('numeroDaComunidade');
        expect(res.body.data).toHaveProperty('quantidadeMembros');
        // carismas é sempre um array (vazio quando a comunidade não tem pessoas com carisma)
        expect(Array.isArray(res.body.data.carismas)).toBe(true);
        for (const carisma of res.body.data.carismas) {
          expect(carisma).toHaveProperty('id');
          expect(carisma).toHaveProperty('descricao');
          expect(carisma).toHaveProperty('tipo');
          expect(Array.isArray(carisma.pessoas)).toBe(true);
        }
      });
  });

  it(`/${principal} (POST) - 201 | ADMIN cadastra comunidade em qualquer paroquia`, async () => {
    const numerosUsados = await prisma.comunidade.findMany({
      where: { paroquiaId: paroquiaForaDoEscopo },
      select: { numeroDaComunidade: true },
    });
    const numeroLivre = Array.from({ length: 30 }, (_, i) => i + 1).find(
      (n) => !numerosUsados.some((c) => c.numeroDaComunidade === n),
    );

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .set('Content-Type', 'application/json')
      .send({
        numeroDaComunidade: numeroLivre,
        quantidadeMembros: 10,
        paroquiaId: paroquiaForaDoEscopo,
      })
      .expect(201);

    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data.paroquia.id).toBe(paroquiaForaDoEscopo);
  });

  it(`/${principal}/:id (PATCH) - 200 | ADMIN atualiza comunidade de qualquer paroquia`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaForaDoEscopo },
    });

    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidade.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .set('Content-Type', 'application/json')
      .send({ quantidadeMembros: 30 })
      .expect(200);
  });

  it(`/${principal}/:id/pessoa/:pessoaId (POST) - 201 | SECRETARIA_PAROQUIA adiciona pessoa em comunidade da propria paroquia`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaDoUsuario },
    });
    const vinculadas = await prisma.comunidadePessoa.findMany({
      where: { comunidadeId: comunidade.id },
      select: { pessoaId: true },
    });
    const pessoa = await prisma.pessoa.findFirst({
      where: { id: { notIn: vinculadas.map((v) => v.pessoaId) } },
      select: { id: true },
    });
    expect(pessoa).toBeDefined();

    await request(app.getHttpServer())
      .post(`/${principal}/${comunidade.id}/pessoa/${pessoa.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(201);

    // Cleanup: desfaz o vínculo criado pelo teste
    await request(app.getHttpServer())
      .delete(`/${principal}/${comunidade.id}/pessoa/${pessoa.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
  });

  it(`/${principal}/:id/pessoa/:pessoaId (POST) - 403 | SECRETARIA_PAROQUIA nao adiciona pessoa em comunidade fora das suas paroquias`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaForaDoEscopo },
    });
    const pessoa = await prisma.pessoa.findFirst({ select: { id: true } });

    return request(app.getHttpServer())
      .post(`/${principal}/${comunidade.id}/pessoa/${pessoa.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal}/:id/pessoa/:pessoaId (POST) - 403 | SECRETARIA_PAROQUIA nao adiciona pessoa de outra paroquia a comunidade da propria paroquia`, async () => {
    const comunidade = await prisma.comunidade.findFirstOrThrow({
      where: { paroquiaId: paroquiaDoUsuario },
    });
    const comunidadeOutra = await prisma.comunidade.findFirstOrThrow({
      where: { paroquiaId: paroquiaForaDoEscopo },
    });

    const pessoaOutra = await prisma.pessoa.create({
      data: {
        externalId: `e2e-comunidade-bypass-${Date.now()}`,
        situacaoReligiosaId: 1,
      },
      select: { id: true },
    });
    await prisma.comunidadePessoa.create({
      data: {
        pessoaId: pessoaOutra.id,
        comunidadeId: comunidadeOutra.id,
        dataEntrada: new Date(),
      },
    });

    const response = await request(app.getHttpServer())
      .post(`/${principal}/${comunidade.id}/pessoa/${pessoaOutra.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`);

    expect(response.status).toBe(403);
    expect(response.body.statusCode).toBe(403);

    // Cleanup: remove o vínculo e a pessoa criada pelo teste
    await prisma.comunidadePessoa.deleteMany({
      where: { pessoaId: pessoaOutra.id },
    });
    await prisma.pessoa.delete({ where: { id: pessoaOutra.id } });
  });

  it(`/${principal}/:id/pessoa/:pessoaId (DELETE) - 403 | SECRETARIA_PAROQUIA nao remove pessoa em comunidade fora das suas paroquias`, async () => {
    const comunidade = await prisma.comunidade.findFirst({
      where: { paroquiaId: paroquiaForaDoEscopo },
    });
    const pessoa = await prisma.pessoa.findFirst({ select: { id: true } });

    return request(app.getHttpServer())
      .delete(`/${principal}/${comunidade.id}/pessoa/${pessoa.id}`)
      .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  describe('auditoria de usuário', () => {
    let secretariaUserId = '';
    let adminUserId = '';

    beforeAll(async () => {
      const secretaria = await prisma.user.findUniqueOrThrow({
        where: { email: 'secretaria@admin.com' },
      });
      secretariaUserId = secretaria.id;
      const admin = await prisma.user.findUniqueOrThrow({
        where: { email: 'admin@admin.com' },
      });
      adminUserId = admin.id;
    });

    it(`/${principal} (POST) - 201 | registra o usuário autenticado e não expõe auditoria`, async () => {
      const numerosUsados = await prisma.comunidade.findMany({
        where: { paroquiaId: paroquiaDoUsuario },
        select: { numeroDaComunidade: true },
      });
      const numeroLivre = Array.from({ length: 60 }, (_, i) => i + 1).find(
        (n) => !numerosUsados.some((c) => c.numeroDaComunidade === n),
      );

      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send({
          numeroDaComunidade: numeroLivre,
          quantidadeMembros: 10,
          paroquiaId: paroquiaDoUsuario,
        });

      expect(response.status).toBe(201);
      expect(response.body.data).not.toHaveProperty('cadastradoPorId');
      expect(response.body.data).not.toHaveProperty('atualizadoPorId');

      const criada = await prisma.comunidade.findUniqueOrThrow({
        where: { id: response.body.data.id },
      });
      expect(criada.cadastradoPorId).toBe(secretariaUserId);
      expect(criada.atualizadoPorId).toBe(secretariaUserId);
    });

    it(`/${principal}/:id (PATCH) - 200 | registra o usuário autenticado em atualizadoPorId`, async () => {
      const comunidade = await prisma.comunidade.findFirstOrThrow({
        where: { paroquiaId: paroquiaDoUsuario },
      });
      await prisma.comunidade.update({
        where: { id: comunidade.id },
        data: { cadastradoPorId: null, atualizadoPorId: null },
      });

      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidade.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ quantidadeMembros: 42 });

      expect(response.status).toBe(200);
      expect(response.body.data).not.toHaveProperty('atualizadoPorId');

      const atualizada = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidade.id },
      });
      expect(atualizada.atualizadoPorId).toBe(adminUserId);
    });

    it(`/${principal}/:id/pessoa/:pessoaId (POST) - 201 | registra o autor no vínculo comunidadePessoa`, async () => {
      const comunidade = await prisma.comunidade.findFirstOrThrow({
        where: { paroquiaId: paroquiaDoUsuario },
      });
      const vinculadas = await prisma.comunidadePessoa.findMany({
        where: { comunidadeId: comunidade.id },
        select: { pessoaId: true },
      });
      const pessoa = await prisma.pessoa.findFirstOrThrow({
        where: { id: { notIn: vinculadas.map((v) => v.pessoaId) } },
        select: { id: true },
      });

      const response = await request(app.getHttpServer())
        .post(`/${principal}/${comunidade.id}/pessoa/${pessoa.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`);

      expect(response.status).toBe(201);
      expect(response.body.data).not.toHaveProperty('cadastradoPorId');

      const vinculo = await prisma.comunidadePessoa.findFirstOrThrow({
        where: { comunidadeId: comunidade.id, pessoaId: pessoa.id },
      });
      expect(vinculo.cadastradoPorId).toBe(secretariaUserId);
      expect(vinculo.atualizadoPorId).toBe(secretariaUserId);

      await prisma.comunidadePessoa.delete({
        where: {
          comunidadeId_pessoaId: {
            comunidadeId: comunidade.id,
            pessoaId: pessoa.id,
          },
        },
      });
    });

    it(`/${principal}/:id/etapa (POST e PATCH) - 201/200 | registra a auditoria em comunidadeEtapa`, async () => {
      const comunidade = await prisma.comunidade.findFirstOrThrow({
        where: { paroquiaId: paroquiaDoUsuario },
      });
      const etapa = await prisma.etapa.findFirstOrThrow();

      const criada = await request(app.getHttpServer())
        .post(`/${principal}/${comunidade.id}/etapa`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send({ etapaId: etapa.id });

      expect(criada.status).toBe(201);
      expect(criada.body.data).not.toHaveProperty('cadastradoPorId');

      const etapaCriada = await prisma.comunidadeEtapa.findUniqueOrThrow({
        where: { id: criada.body.data.id },
      });
      expect(etapaCriada.cadastradoPorId).toBe(secretariaUserId);
      expect(etapaCriada.atualizadoPorId).toBe(secretariaUserId);

      await prisma.comunidadeEtapa.update({
        where: { id: etapaCriada.id },
        data: { atualizadoPorId: null },
      });

      const atualizada = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidade.id}/etapa/${etapaCriada.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ etapaId: etapa.id, observacao: 'Atualizada no e2e' });

      expect(atualizada.status).toBe(200);
      expect(atualizada.body.data).not.toHaveProperty('atualizadoPorId');

      const etapaAtualizada = await prisma.comunidadeEtapa.findUniqueOrThrow({
        where: { id: etapaCriada.id },
      });
      expect(etapaAtualizada.atualizadoPorId).toBe(adminUserId);

      await prisma.comunidadeEtapa.delete({ where: { id: etapaCriada.id } });
    });
  });

  describe('equipe que leva a comunidade', () => {
    let equipeId = 0;
    let outraEquipeId = 0;
    let comunidadeComEquipeId = 0;
    let comunidadeSemEquipeId = 0;
    const comunidadesCriadas: number[] = [];
    const equipesCriadas: number[] = [];
    const etapasCriadas: number[] = [];

    const proximoNumeroLivre = async (paroquiaId: number) => {
      const numerosUsados = await prisma.comunidade.findMany({
        where: { paroquiaId },
        select: { numeroDaComunidade: true },
      });
      return Array.from({ length: 200 }, (_, i) => i + 1).find(
        (n) => !numerosUsados.some((c) => c.numeroDaComunidade === n),
      );
    };

    beforeAll(async () => {
      const tipoEquipe = await prisma.tipoEquipe.findFirstOrThrow();
      const sufixo = Date.now();
      const equipe = await prisma.equipe.create({
        data: {
          descricao: `Equipe atual e2e ${sufixo}`,
          tipoEquipeId: tipoEquipe.id,
          numeroEquipeNaComunidade: 1,
        },
      });
      const outraEquipe = await prisma.equipe.create({
        data: {
          descricao: `Outra equipe e2e ${sufixo}`,
          tipoEquipeId: tipoEquipe.id,
          numeroEquipeNaComunidade: 2,
        },
      });
      equipeId = equipe.id;
      outraEquipeId = outraEquipe.id;
      equipesCriadas.push(equipe.id, outraEquipe.id);
    });

    afterAll(async () => {
      await prisma.comunidade.updateMany({
        where: { equipeId: { in: equipesCriadas } },
        data: { equipeId: null },
      });
      if (etapasCriadas.length) {
        await prisma.comunidadeEtapa.deleteMany({
          where: { id: { in: etapasCriadas } },
        });
      }
      if (comunidadesCriadas.length) {
        await prisma.comunidade.deleteMany({
          where: { id: { in: comunidadesCriadas } },
        });
      }
      if (equipesCriadas.length) {
        await prisma.equipe.deleteMany({ where: { id: { in: equipesCriadas } } });
      }
    });

    it(`/${principal} (POST) - 201 | cadastra comunidade com equipe atual e expõe equipeQueLevaComunidade`, async () => {
      const numero = await proximoNumeroLivre(paroquiaDoUsuario);
      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          numeroDaComunidade: numero,
          quantidadeMembros: 10,
          paroquiaId: paroquiaDoUsuario,
          equipeId,
        });

      expect(response.status).toBe(201);
      comunidadeComEquipeId = response.body.data.id;
      comunidadesCriadas.push(comunidadeComEquipeId);
      expect(response.body.data.equipeQueLevaComunidade).toMatchObject({
        id: equipeId,
      });
      expect(response.body.data).not.toHaveProperty('cadastradoPorId');
      expect(response.body.data).not.toHaveProperty('atualizadoPorId');

      const persistida = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(persistida.equipeId).toBe(equipeId);
    });

    it(`/${principal} (POST) - 201 | cadastra comunidade sem equipe com equipeQueLevaComunidade nulo`, async () => {
      const numero = await proximoNumeroLivre(paroquiaDoUsuario);
      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          numeroDaComunidade: numero,
          quantidadeMembros: 10,
          paroquiaId: paroquiaDoUsuario,
        });

      expect(response.status).toBe(201);
      comunidadeSemEquipeId = response.body.data.id;
      comunidadesCriadas.push(comunidadeSemEquipeId);
      expect(response.body.data.equipeQueLevaComunidade).toBeNull();

      const persistida = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeSemEquipeId },
      });
      expect(persistida.equipeId).toBeNull();
    });

    it(`/${principal} (POST) - 404 | não cadastra comunidade com equipe inexistente`, async () => {
      const numero = await proximoNumeroLivre(paroquiaDoUsuario);
      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          numeroDaComunidade: numero,
          quantidadeMembros: 10,
          paroquiaId: paroquiaDoUsuario,
          equipeId: 999999999,
        });

      expect(response.status).toBe(404);
      const criada = await prisma.comunidade.findFirst({
        where: { numeroDaComunidade: numero, paroquiaId: paroquiaDoUsuario },
      });
      expect(criada).toBeNull();
    });

    it.each([0, -1, 1.5, 'abc'])(
      `/${principal} (POST) - 400 | rejeita equipeId inválido (%s)`,
      async (valor) => {
        const numero = await proximoNumeroLivre(paroquiaDoUsuario);
        const response = await request(app.getHttpServer())
          .post(`/${principal}`)
          .set('Authorization', `Bearer ${tokenAdmin}`)
          .send({
            numeroDaComunidade: numero,
            quantidadeMembros: 10,
            paroquiaId: paroquiaDoUsuario,
            equipeId: valor,
          });

        expect(response.status).toBe(400);
      },
    );

    it(`/${principal}/:id (GET) - 200 | detalhe expõe a equipe serializada no contrato de /equipe`, async () => {
      const response = await request(app.getHttpServer())
        .get(`/${principal}/${comunidadeComEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(response.status).toBe(200);
      expect(response.body.data.equipeQueLevaComunidade).toMatchObject({
        id: equipeId,
        tipoEquipe: { id: expect.any(Number), descricao: expect.any(String) },
        pessoas: [],
        paroquias: [],
      });
      expect(response.body.data.equipeQueLevaComunidade).toHaveProperty(
        'createdAt',
      );
      expect(response.body.data.equipeQueLevaComunidade).toHaveProperty(
        'updatedAt',
      );
      expect(response.body.data.equipeQueLevaComunidade).toHaveProperty(
        'descricao',
      );
    });

    it(`/${principal}/:id (GET) - 200 | detalhe de comunidade sem equipe expõe equipeQueLevaComunidade nulo`, async () => {
      const response = await request(app.getHttpServer())
        .get(`/${principal}/${comunidadeSemEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(response.status).toBe(200);
      expect(response.body.data.equipeQueLevaComunidade).toBeNull();
    });

    it(`/${principal} (GET) - 200 | listagem expõe equipeQueLevaComunidade em todas as comunidades`, async () => {
      const response = await request(app.getHttpServer())
        .get(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(response.status).toBe(200);
      for (const comunidade of response.body.data) {
        expect(comunidade).toHaveProperty('equipeQueLevaComunidade');
      }
      const comEquipe = response.body.data.find(
        (c: { id: number }) => c.id === comunidadeComEquipeId,
      );
      expect(comEquipe.equipeQueLevaComunidade).toMatchObject({ id: equipeId });
      const semEquipe = response.body.data.find(
        (c: { id: number }) => c.id === comunidadeSemEquipeId,
      );
      expect(semEquipe.equipeQueLevaComunidade).toBeNull();
    });

    it(`/${principal}/:id (PATCH) - 200 | troca a equipe atual e retorna equipeQueLevaComunidade`, async () => {
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidadeSemEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ equipeId: outraEquipeId });

      expect(response.status).toBe(200);
      expect(response.body.data.equipeQueLevaComunidade).toMatchObject({
        id: outraEquipeId,
      });
      const persistida = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeSemEquipeId },
      });
      expect(persistida.equipeId).toBe(outraEquipeId);
    });

    it(`/${principal}/:id (PATCH) - 200 | omissão de equipeId preserva a equipe atual`, async () => {
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidadeSemEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ quantidadeMembros: 12 });

      expect(response.status).toBe(200);
      expect(response.body.data.equipeQueLevaComunidade).toMatchObject({
        id: outraEquipeId,
      });
      const persistida = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeSemEquipeId },
      });
      expect(persistida.equipeId).toBe(outraEquipeId);
    });

    it(`/${principal}/:id (PATCH) - 200 | equipeId null limpa a equipe atual e retorna nulo`, async () => {
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidadeSemEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ equipeId: null });

      expect(response.status).toBe(200);
      expect(response.body.data.equipeQueLevaComunidade).toBeNull();
      const persistida = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeSemEquipeId },
      });
      expect(persistida.equipeId).toBeNull();
    });

    it(`/${principal}/:id (PATCH) - 404 | não altera comunidade com equipe inexistente`, async () => {
      const antes = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidadeComEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ equipeId: 999999999 });

      expect(response.status).toBe(404);
      const depois = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(depois.equipeId).toBe(antes.equipeId);
    });

    it.each([0, -1, 1.5, 'abc'])(
      `/${principal}/:id (PATCH) - 400 | rejeita equipeId inválido (%s)`,
      async (valor) => {
        const response = await request(app.getHttpServer())
          .patch(`/${principal}/${comunidadeComEquipeId}`)
          .set('Authorization', `Bearer ${tokenAdmin}`)
          .send({ equipeId: valor });

        expect(response.status).toBe(400);
      },
    );

    it(`/${principal}/:id (PATCH) - 403 | não altera equipe de comunidade fora do escopo`, async () => {
      const comunidadeFora = await prisma.comunidade.findFirstOrThrow({
        where: { paroquiaId: paroquiaForaDoEscopo },
      });
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${comunidadeFora.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send({ equipeId });

      expect(response.status).toBe(403);
      const depois = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeFora.id },
      });
      expect(depois.equipeId).not.toBe(equipeId);
    });

    it('etapas com equipe histórica não alteram a equipe atual da comunidade', async () => {
      const etapa = await prisma.etapa.findFirstOrThrow();
      await request(app.getHttpServer())
        .patch(`/${principal}/${comunidadeComEquipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ equipeId })
        .expect(200);

      const criada = await request(app.getHttpServer())
        .post(`/${principal}/${comunidadeComEquipeId}/etapa`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ etapaId: etapa.id, equipeId: outraEquipeId });

      expect(criada.status).toBe(201);
      etapasCriadas.push(criada.body.data.id);
      expect(criada.body.data.equipeId).toBe(outraEquipeId);

      let comunidade = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(comunidade.equipeId).toBe(equipeId);

      const editada = await request(app.getHttpServer())
        .patch(
          `/${principal}/${comunidadeComEquipeId}/etapa/${criada.body.data.id}`,
        )
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ etapaId: etapa.id, equipeId: null, observacao: 'Histórica' });

      expect(editada.status).toBe(200);
      comunidade = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(comunidade.equipeId).toBe(equipeId);

      const semEquipe = await request(app.getHttpServer())
        .post(`/${principal}/${comunidadeComEquipeId}/etapa`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ etapaId: etapa.id });

      expect(semEquipe.status).toBe(201);
      etapasCriadas.push(semEquipe.body.data.id);
      comunidade = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(comunidade.equipeId).toBe(equipeId);

      await request(app.getHttpServer())
        .delete(
          `/${principal}/${comunidadeComEquipeId}/etapa/${criada.body.data.id}`,
        )
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);
      comunidade = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(comunidade.equipeId).toBe(equipeId);
    });

    it(`/${principal} (GET) - 200 | comunidade vinculada permanece intacta após DELETE /equipe bloqueado`, async () => {
      const response = await request(app.getHttpServer())
        .delete(`/equipe/${equipeId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(response.status).toBe(409);
      expect(response.body.error).toBe('Conflict');
      expect(response.body.statusCode).toBe(409);

      const comunidade = await prisma.comunidade.findUniqueOrThrow({
        where: { id: comunidadeComEquipeId },
      });
      expect(comunidade.equipeId).toBe(equipeId);
      const equipe = await prisma.equipe.findUnique({
        where: { id: equipeId },
      });
      expect(equipe).not.toBeNull();
    });
  });
});
