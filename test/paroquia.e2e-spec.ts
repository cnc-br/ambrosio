import { INestApplication } from '@nestjs/common';
import { setupTestModule } from './test-setup.js';
import request from 'supertest';
import { faker } from '@faker-js/faker/locale/pt_BR';
import { PrismaService } from 'src/prisma.service.js';

describe('ParoquiaController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'paroquia';
  let token = '';
  let tokenSecretariaCnc = '';
  let tokenSecretariaParoquia = '';

  const login = async (email: string) => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'admin' });

    return response.body.data.access_token;
  };

  beforeAll(async () => {
    app = await setupTestModule();
    prisma = app.get(PrismaService);

    token = await login('admin@admin.com');
    tokenSecretariaCnc = await login('secretaria-cnc@admin.com');
    tokenSecretariaParoquia = await login('secretaria@admin.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it(`/${principal} (GET) - 401 | nao pode ver paroquia se nao tiver autenticado`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal} (GET) - 403 | nao pode ver paroquia se nao tiver permissao`, async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ronaldinho@admin.com', password: 'admin' });

    const tokenNaoPermitido = response.body.data.access_token;

    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenNaoPermitido}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Você não tem permissão para read paroquia',
        );
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal} (GET) - 403 | nao pode ver paroquia by id se nao tiver permissao`, async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ronaldinho@admin.com', password: 'admin' });

    const tokenNaoPermitido = response.body.data.access_token;

    return request(app.getHttpServer())
      .get(`/${principal}/1`)
      .set('Authorization', `Bearer ${tokenNaoPermitido}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Você não tem permissão para read paroquia',
        );
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal} (GET) - 404 | deve retornar paroquia nao encontrada by id`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}/4324`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Paroquia' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal} (GET) - 200 | deve retornar paroquias com campos obrigatórios preenchidos`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        const paroquia = res.body.data[0];

        // Verifica se a estrutura básica está correta
        expect(res.body).toHaveProperty('server');
        expect(res.body).toHaveProperty('total');
        expect(res.body).toHaveProperty('page');
        expect(res.body).toHaveProperty('limit');
        expect(res.body.data).toBeInstanceOf(Array);

        // Valida campos obrigatórios da paroquia
        expect(paroquia).toHaveProperty('id');
        expect(paroquia).toHaveProperty('descricao');

        // Valida se 'endereco' está preenchido corretamente
        expect(paroquia.endereco).toBeDefined();
        expect(paroquia.endereco).toHaveProperty('id');
        expect(paroquia.endereco).toHaveProperty('cep');
        expect(paroquia.endereco).toHaveProperty('logradouro');
        expect(paroquia.endereco).toHaveProperty('cidade');
        expect(paroquia.endereco.cidade).toHaveProperty('estado');
        expect(paroquia.endereco.cidade.estado).toHaveProperty('pais');
        expect(paroquia.endereco).toHaveProperty('bairro');
        expect(paroquia.endereco).toHaveProperty('numero');
        expect(paroquia.endereco).toHaveProperty('observacao');

        // Valida se diocese esta no response
        expect(paroquia.diocese).toHaveProperty('id');
        expect(paroquia.diocese).toHaveProperty('descricao');
        expect(paroquia.diocese.endereco).toBeDefined();
        expect(paroquia.diocese.endereco).toHaveProperty('id');
        expect(paroquia.diocese.endereco).toHaveProperty('cep');
        expect(paroquia.diocese.endereco).toHaveProperty('logradouro');
        expect(paroquia.diocese.endereco).toHaveProperty('cidade');
        expect(paroquia.diocese.endereco.cidade).toHaveProperty('estado');
        expect(paroquia.diocese.endereco.cidade.estado).toHaveProperty('pais');
        expect(paroquia.diocese.endereco).toHaveProperty('bairro');
        expect(paroquia.diocese.endereco).toHaveProperty('numero');
        expect(paroquia.diocese.endereco).toHaveProperty('observacao');
        // Valida se 'tipoDiocese' está preenchido corretamente
        expect(paroquia.diocese.tipoDiocese).toBeDefined();
        expect(paroquia.diocese.tipoDiocese).toHaveProperty('id');
        expect(paroquia.diocese.tipoDiocese).toHaveProperty('descricao');
        expect(paroquia.setor).toHaveProperty('id');
      });
  });

  it(`/${principal}/:id (GET) - 200 | deve retornar uma única paróquia com todos os campos obrigatórios`, async () => {
    const res = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const paroquia = res.body.data[0];
    const id = paroquia.id;

    const singleRes = await request(app.getHttpServer())
      .get(`/${principal}/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const item = singleRes.body.data;

    expect(item).toHaveProperty('id', id);
    expect(item).toHaveProperty('descricao');
    expect(item.endereco).toBeDefined();
    expect(item.endereco).toHaveProperty('id');
    expect(item.diocese).toBeDefined();
    expect(item.diocese).toHaveProperty('id');
  });

  it(`/${principal}?dioceseId=1 (GET) - 200 | deve retornar paróquias filtradas pela diocese`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}?dioceseId=1`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.length).toBeGreaterThan(0);
        res.body.data.forEach((paroquia) => {
          expect(paroquia.diocese).toBeDefined();
          expect(paroquia.diocese.id).toBe(1);
        });
      });
  });

  it(`/${principal}?dioceseId=999 (GET) - 200 | deve retornar lista vazia se diocese não for encontrada`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}?dioceseId=999`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toBeInstanceOf(Array);
        expect(res.body.data.length).toBe(0);
      });
  });

  it(`/${principal} (POST) - 201 | deve criar uma paroquia com campos válidos`, async () => {
    const paroquiaData = {
      descricao: 'Catedral N. Sra. do Desterro',
      diocese: { id: 1 },
      setor: { id: 1 },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const response = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(paroquiaData)
      .expect(201);

    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data.descricao).toBe(paroquiaData.descricao);
    expect(response.body.data.diocese.id).toBe(paroquiaData.diocese.id);
    expect(response.body.data.endereco.cep).toBe(paroquiaData.endereco.cep);
    expect(response.body.data.endereco.bairro).toBe(
      paroquiaData.endereco.bairro,
    );
    expect(response.body.data.endereco.logradouro).toBe(
      paroquiaData.endereco.logradouro,
    );
    expect(response.body.data.endereco.numero).toBe(
      paroquiaData.endereco.numero,
    );
    expect(response.body.data.endereco.cidade.nome).toBe(
      paroquiaData.endereco.cidade,
    );
    expect(response.body.data.endereco.cidade.estado.sigla).toBe(
      paroquiaData.endereco.UF,
    );
    expect(response.body.data.endereco.cidade.estado.pais.nome).toBe('Brasil');
    expect(response.body.data.endereco.observacao).toBeDefined();
    expect(response.body.data.setor.id).toBe(1);
  });

  it(`/${principal} (POST) - 404 | nao deve criar uma paroquia quando diocese invalida`, async () => {
    const dioceseData = {
      descricao: faker.company.name(),
      diocese: { id: 489 },
      setor: { id: 1 },
      endereco: {
        cep: faker.location.zipCode('########'),
        logradouro: faker.location.streetAddress(),
        numero: '32',
        bairro: faker.location.secondaryAddress(),
        UF: 'SP',
        cidade: 'Nuporanga',
      },
    };

    await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(dioceseData)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Diocese' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal} (POST) - 404 | nao deve criar uma paroquia quando setor nao existe`, async () => {
    const dioceseData = {
      descricao: faker.company.name(),
      diocese: { id: 1 },
      setor: { id: 516 },
      endereco: {
        cep: faker.location.zipCode('########'),
        logradouro: faker.location.streetAddress(),
        numero: '32',
        bairro: faker.location.secondaryAddress(),
        UF: 'SP',
        cidade: 'Nuporanga',
      },
    };

    await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(dioceseData)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Setor' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal} (POST) - 400 | nao deve criar uma paroquia quando diocese null`, async () => {
    const dioceseData = {
      descricao: faker.company.name(),
      endereco: {
        cep: faker.location.zipCode('########'),
        logradouro: faker.location.streetAddress(),
        numero: '32',
        bairro: faker.location.secondaryAddress(),
        UF: 'SP',
        cidade: 'Nuporanga',
      },
    };

    await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(dioceseData)
      .expect(400)
      .expect((res) => {
        expect(res.body.message[0]).toBe(`diocese must be an object`);
        expect(res.body.error).toBe('Bad Request');
        expect(res.body.statusCode).toBe(400);
      });
  });

  it(`/${principal} (POST) - 401 | deve falhar sem autenticação`, async () => {
    await request(app.getHttpServer())
      .post(`/${principal}`)
      .send({ descricao: 'Diocese sem token' })
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal}/1 (PATCH) - 401 | deve falhar sem autenticação by id`, async () => {
    await request(app.getHttpServer())
      .patch(`/${principal}/1`)
      .send({ descricao: 'Diocese sem token' })
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal}/4848 (PATCH) - 404 | deve falhar quando diocese nao existe`, async () => {
    await request(app.getHttpServer())
      .patch(`/${principal}/4848`)
      .set('Content-Type', 'application/json')
      .set('Authorization', `Bearer ${token}`)
      .send({ descricao: 'Diocese sem token' })
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          "O registro de 'Paroquia' não foi encontrado.",
        );
      });
  });

  it(`/${principal} (PATCH) - 200 | deve atualizar uma paroquia com campos válidos`, async () => {
    const paroquiaData = {
      descricao: 'Nossa Senhora das Dores',
      diocese: { id: 6 },
      endereco: {
        id: 9,
        cep: '37990000',
        logradouro: 'Rua Tiradentes',
        numero: '4848',
        bairro: 'Centro',
        cidade: 'Ibiraci',
        UF: 'MG',
      },
    };

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/3`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(paroquiaData);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data.descricao).toBe(paroquiaData.descricao);
    expect(response.body.data.diocese.id).toBe(paroquiaData.diocese.id);
    expect(response.body.data.endereco.cep).toBe(paroquiaData.endereco.cep);
    expect(response.body.data.endereco.bairro).toBe(
      paroquiaData.endereco.bairro,
    );
    expect(response.body.data.endereco.numero).toBe(
      paroquiaData.endereco.numero,
    );
    expect(response.body.data.endereco.logradouro).toBe(
      paroquiaData.endereco.logradouro,
    );
    expect(response.body.data.endereco.cidade.nome).toBe(
      paroquiaData.endereco.cidade,
    );
    expect(response.body.data.endereco.cidade.estado.sigla).toBe(
      paroquiaData.endereco.UF,
    );
  });

  it(`/${principal}/:id (PATCH) - 200 | deve atualizar o setor da paroquia quando informado`, async () => {
    const paroquiaData = {
      descricao: `Paroquia para atualizar setor ${Date.now()}`,
      diocese: { id: 1 },
      setor: { id: 1 },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const created = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(paroquiaData)
      .expect(201);

    const paroquiaId = created.body.data.id;
    const enderecoId = created.body.data.endereco.id;

    const patchData = {
      descricao: 'Paroquia com setor atualizado',
      diocese: { id: 1 },
      setor: { id: 2 },
      endereco: {
        id: enderecoId,
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${paroquiaId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(patchData)
      .expect(200);

    expect(response.body.data.id).toBe(paroquiaId);
    expect(response.body.data.descricao).toBe(patchData.descricao);
    expect(response.body.data.setor.id).toBe(2);
  });

  it(`/${principal}/:id (PATCH) - 200 | deve manter o setor atual quando setor nao informado`, async () => {
    const paroquiaData = {
      descricao: `Paroquia para manter setor ${Date.now()}`,
      diocese: { id: 1 },
      setor: { id: 1 },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const created = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(paroquiaData)
      .expect(201);

    const paroquiaId = created.body.data.id;
    const enderecoId = created.body.data.endereco.id;

    const patchData = {
      descricao: 'Paroquia sem setor no payload',
      diocese: { id: 1 },
      endereco: {
        id: enderecoId,
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${paroquiaId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(patchData)
      .expect(200);

    expect(response.body.data.id).toBe(paroquiaId);
    expect(response.body.data.descricao).toBe(patchData.descricao);
    expect(response.body.data.setor.id).toBe(1);
  });

  it(`/${principal} (PATCH) - 404 | não deve atualizar uma paroquia com id endereco que nao pertence a ela mesma`, async () => {
    const dioceseData = {
      descricao: faker.company.name(),
      diocese: { id: 1 },
      endereco: {
        id: 9874,
        cep: faker.location.zipCode('########'),
        logradouro: faker.location.streetAddress(),
        numero: '1226',
        bairro: faker.location.secondaryAddress(),
        cidade: faker.location.city(),
        UF: 'SP',
      },
    };

    await request(app.getHttpServer())
      .patch(`/${principal}/1`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(dioceseData)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Endereço id 9874 não encontrada para essa paroquia.',
        );
        expect(res.body.error).toBe('Not Found');
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal}/1 (DELETE) - 401 | nao pode excluir paroquia sem autenticacao`, () => {
    return request(app.getHttpServer())
      .delete(`/${principal}/1`)
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal}/1 (DELETE) - 403 | nao pode excluir paroquia sem permissao`, async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ronaldinho@admin.com', password: 'admin' });

    const tokenNaoPermitido = response.body.data.access_token;

    return request(app.getHttpServer())
      .delete(`/${principal}/1`)
      .set('Authorization', `Bearer ${tokenNaoPermitido}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Você não tem permissão para delete paroquia',
        );
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal}/987654 (DELETE) - 404 | nao pode excluir paroquia inexistente`, () => {
    return request(app.getHttpServer())
      .delete(`/${principal}/987654`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Paroquia' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal} (DELETE) - 409 | nao exclui paroquia que possui comunidade vinculada`, async () => {
    const paroquiaData = {
      descricao: `Paroquia com comunidade ${Date.now()}`,
      diocese: { id: 1 },
      setor: { id: 1 },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const created = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(paroquiaData)
      .expect(201);

    const paroquiaId = created.body.data.id;

    const comunidadeCreated = await request(app.getHttpServer())
      .post('/comunidade')
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send({
        numeroDaComunidade: 1,
        quantidadeMembros: 10,
        paroquiaId,
      })
      .expect(201);

    const comunidadeId = comunidadeCreated.body.data.id;

    await request(app.getHttpServer())
      .delete(`/${principal}/${paroquiaId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Não é possível excluir a paróquia: existem comunidades vinculadas.',
        );
        expect(res.body.error).toBe('Conflict');
        expect(res.body.statusCode).toBe(409);
      });

    // A paróquia e a comunidade permanecem intactas
    await request(app.getHttpServer())
      .get(`/${principal}/${paroquiaId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/comunidade/${comunidadeId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it(`/${principal} (DELETE) - 200 | exclui paroquia sem comunidades e remove o endereco`, async () => {
    const paroquiaData = {
      descricao: `Paroquia sem comunidade ${Date.now()}`,
      diocese: { id: 1 },
      setor: { id: 1 },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    };

    const created = await request(app.getHttpServer())
      .post(`/${principal}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send(paroquiaData)
      .expect(201);

    const paroquiaId = created.body.data.id;
    const enderecoId = created.body.data.endereco.id;

    const deleted = await request(app.getHttpServer())
      .delete(`/${principal}/${paroquiaId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(deleted.body.data.id).toBe(paroquiaId);

    await request(app.getHttpServer())
      .get(`/${principal}/${paroquiaId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/endereco/${enderecoId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  describe('gestão de paróquias pelo SECRETARIA_CNC', () => {
    const payloadCreate = (setorId: number, descricao: string) => ({
      descricao,
      diocese: { id: 1 },
      setor: { id: setorId },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    });

    const criarParoquiaDireto = async (setorId: number) => {
      const cidade = await prisma.cidade.findFirstOrThrow({
        where: { nome: 'Franca' },
      });
      const endereco = await prisma.endereco.create({
        data: {
          cep: '14400000',
          logradouro: 'Rua de Teste',
          numero: '10',
          bairro: 'Centro',
          cidadeId: cidade.id,
        },
      });

      return prisma.paroquia.create({
        data: {
          descricao: `Teste setor ${setorId} ${Date.now()}`.slice(0, 50),
          dioceseId: 1,
          enderecoId: endereco.id,
          setorId,
        },
      });
    };

    const payloadUpdate = async (paroquiaId: number) => {
      const paroquia = await prisma.paroquia.findUniqueOrThrow({
        where: { id: paroquiaId },
        include: { endereco: true },
      });

      return {
        descricao: `Atualizada ${Date.now()}`.slice(0, 50),
        diocese: { id: paroquia.dioceseId },
        endereco: {
          id: paroquia.enderecoId,
          cep: paroquia.endereco.cep,
          logradouro: paroquia.endereco.logradouro,
          numero: paroquia.endereco.numero,
          bairro: paroquia.endereco.bairro,
          cidade: 'Franca',
          UF: 'SP',
        },
      };
    };

    it(`/${principal} (POST) - 201 | SECRETARIA_CNC cadastra paróquia na própria região`, async () => {
      const descricao = `CNC própria ${Date.now()}`.slice(0, 50);

      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send(payloadCreate(1, descricao))
        .expect(201);

      expect(response.body.data.descricao).toBe(descricao);
      expect(response.body.data.setor.id).toBe(1);
    });

    it(`/${principal} (POST) - 403 | SECRETARIA_CNC não cadastra paróquia em setor de outra região`, async () => {
      await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send(payloadCreate(5, `CNC alheia ${Date.now()}`.slice(0, 50)))
        .expect(403)
        .expect((res) => {
          expect(res.body.error).toBe('Forbidden');
          expect(res.body.statusCode).toBe(403);
        });
    });

    it(`/${principal}/:id (PATCH) - 200 | SECRETARIA_CNC atualiza paróquia da própria região`, async () => {
      const paroquia = await criarParoquiaDireto(1);

      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${paroquia.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send(await payloadUpdate(paroquia.id))
        .expect(200);

      expect(response.body.data.id).toBe(paroquia.id);
    });

    it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_CNC não atualiza paróquia de setor de outra região`, async () => {
      const paroquia = await criarParoquiaDireto(5);

      await request(app.getHttpServer())
        .patch(`/${principal}/${paroquia.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send(await payloadUpdate(paroquia.id))
        .expect(403)
        .expect((res) => {
          expect(res.body.error).toBe('Forbidden');
          expect(res.body.statusCode).toBe(403);
        });
    });

    it(`/${principal}/:id (PATCH) - 403 | SECRETARIA_CNC não move paróquia para setor de outra região`, async () => {
      const paroquia = await criarParoquiaDireto(1);

      await request(app.getHttpServer())
        .patch(`/${principal}/${paroquia.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send({
          ...(await payloadUpdate(paroquia.id)),
          setor: { id: 5 },
        })
        .expect(403)
        .expect((res) => {
          expect(res.body.error).toBe('Forbidden');
          expect(res.body.statusCode).toBe(403);
        });
    });

    it(`/${principal}/:id (PATCH) - 200 | SECRETARIA_CNC move paróquia para outro setor da própria região`, async () => {
      const paroquia = await criarParoquiaDireto(1);

      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${paroquia.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send({
          ...(await payloadUpdate(paroquia.id)),
          setor: { id: 2 },
        })
        .expect(200);

      expect(response.body.data.setor.id).toBe(2);
    });

    it(`/${principal}/:id (DELETE) - 200 | SECRETARIA_CNC exclui paróquia da própria região`, async () => {
      const paroquia = await criarParoquiaDireto(1);

      await request(app.getHttpServer())
        .delete(`/${principal}/${paroquia.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .expect(200);
    });

    it(`/${principal}/:id (DELETE) - 403 | SECRETARIA_CNC não exclui paróquia de setor de outra região`, async () => {
      const paroquia = await criarParoquiaDireto(5);

      await request(app.getHttpServer())
        .delete(`/${principal}/${paroquia.id}`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .expect(403)
        .expect((res) => {
          expect(res.body.error).toBe('Forbidden');
          expect(res.body.statusCode).toBe(403);
        });
    });

    it(`/${principal}/:id (PATCH|DELETE) - 404 | SECRETARIA_CNC recebe 404 para paróquia inexistente`, async () => {
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/987654`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .send({
          descricao: 'Inexistente',
          diocese: { id: 1 },
          endereco: {
            id: 1,
            cep: '14400660',
            logradouro: 'Rua do comércio',
            numero: '789',
            bairro: 'Centro',
            cidade: 'Franca',
            UF: 'SP',
          },
        });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe(
        `O registro de 'Paroquia' não foi encontrado.`,
      );

      await request(app.getHttpServer())
        .delete(`/${principal}/987654`)
        .set('Authorization', `Bearer ${tokenSecretariaCnc}`)
        .expect(404);
    });

    it(`/${principal} (POST|PATCH|DELETE) - 403 | SECRETARIA_PAROQUIA não gerencia paróquias`, async () => {
      await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${tokenSecretariaParoquia}`)
        .send(payloadCreate(1, `Paroquia local ${Date.now()}`.slice(0, 50)))
        .expect(403)
        .expect((res) => {
          expect(res.body.message).toBe(
            'Você não tem permissão para create paroquia',
          );
        });

      await request(app.getHttpServer())
        .patch(`/${principal}/1`)
        .set('Authorization', `Bearer ${tokenSecretariaParoquia}`)
        .send(await payloadUpdate(1))
        .expect(403)
        .expect((res) => {
          expect(res.body.message).toBe(
            'Você não tem permissão para update paroquia',
          );
        });

      await request(app.getHttpServer())
        .delete(`/${principal}/1`)
        .set('Authorization', `Bearer ${tokenSecretariaParoquia}`)
        .expect(403)
        .expect((res) => {
          expect(res.body.message).toBe(
            'Você não tem permissão para delete paroquia',
          );
        });
    });
  });

  describe('auditoria de usuário', () => {
    let adminUserId = '';

    const payloadParoquia = () => ({
      descricao: `Paroquia auditoria ${Date.now()}`,
      diocese: { id: 1 },
      setor: { id: 1 },
      endereco: {
        cep: '13208200',
        logradouro: 'Praça Governador Pedro de Toledo',
        numero: 's/n',
        bairro: 'Centro',
        UF: 'SP',
        cidade: 'Judiaí',
      },
    });

    beforeAll(async () => {
      const admin = await prisma.user.findUniqueOrThrow({
        where: { email: 'admin@admin.com' },
      });
      adminUserId = admin.id;
    });

    it(`/${principal} (POST) - 201 | registra o usuário autenticado na paróquia e no endereço`, async () => {
      const response = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${token}`)
        .send(payloadParoquia())
        .expect(201);

      expect(response.body.data).not.toHaveProperty('cadastradoPorId');

      const criada = await prisma.paroquia.findUniqueOrThrow({
        where: { id: response.body.data.id },
      });
      expect(criada.cadastradoPorId).toBe(adminUserId);
      expect(criada.atualizadoPorId).toBe(adminUserId);

      const endereco = await prisma.endereco.findUniqueOrThrow({
        where: { id: response.body.data.endereco.id },
      });
      expect(endereco.cadastradoPorId).toBe(adminUserId);
      expect(endereco.atualizadoPorId).toBe(adminUserId);
    });

    it(`/${principal}/:id (PATCH) - 200 | registra o usuário autenticado em atualizadoPorId`, async () => {
      const criada = await request(app.getHttpServer())
        .post(`/${principal}`)
        .set('Authorization', `Bearer ${token}`)
        .send(payloadParoquia())
        .expect(201);

      await prisma.paroquia.update({
        where: { id: criada.body.data.id },
        data: { cadastradoPorId: null, atualizadoPorId: null },
      });

      const payload = payloadParoquia();
      const response = await request(app.getHttpServer())
        .patch(`/${principal}/${criada.body.data.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          ...payload,
          endereco: {
            ...payload.endereco,
            id: criada.body.data.endereco.id,
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data).not.toHaveProperty('atualizadoPorId');

      const atualizada = await prisma.paroquia.findUniqueOrThrow({
        where: { id: criada.body.data.id },
      });
      expect(atualizada.atualizadoPorId).toBe(adminUserId);
    });
  });
});
