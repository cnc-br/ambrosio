/* eslint-disable @typescript-eslint/no-explicit-any */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from '../test-setup.js';
import { PrismaService } from 'src/prisma.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { mockSaoPedroPessoaService } from '../mocks/sao-pedro-api-mock.js';

describe('Comunidade movimentação de pessoa (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const principal = 'comunidade';
  const sufixo = Date.now();

  let tokenSecretaria = '';
  let tokenCnc = '';
  let tokenSemPermissao = '';

  let paroquiaPropria: { id: number };
  let comunidadeOrigem: { id: number };
  let comunidadeDestino: { id: number };
  let paroquiaExterna: { id: number };
  let comunidadeExterna: { id: number };
  let enderecoExternoId = 0;
  let setorExternoId = 0;
  let regiaoExternaId = 0;

  let pessoaTransf: { id: number };
  let pessoaCorrecao: { id: number };
  let pessoaDefault: { id: number };
  let pessoaReativar: { id: number };
  let casalMarido: { id: number };
  let casalMulher: { id: number };
  let pessoaSemVinculo: { id: number };
  let pessoaSolo: { id: number };
  let conjugeSemVinculo: { id: number };
  let pessoaOutra: { id: number };
  let pessoaCasalMisto: { id: number };
  let conjugeExterno: { id: number };

  const criarPessoa = (apelido: string) =>
    prisma.pessoa.create({
      data: {
        externalId: `m${sufixo}-${apelido}`,
        situacaoReligiosaId: 1,
      },
      select: { id: true },
    });

  const criarVinculo = (
    pessoaId: number,
    comunidadeId: number,
    dataSaida: Date | null = null,
  ) =>
    prisma.comunidadePessoa.create({
      data: { pessoaId, comunidadeId, dataEntrada: new Date(), dataSaida },
    });

  const login = async (email: string): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'admin' });

    return response.body.data.access_token;
  };

  const criarParoquiaEmOutraRegiao = async () => {
    const cidade = await prisma.cidade.findFirstOrThrow({
      where: { nome: 'Franca' },
    });

    const regiao = await prisma.regiao.create({
      data: {
        descricao: `Regiao mov ${sufixo}`.slice(0, 100),
        macroRegiaoId: 1,
      },
    });
    regiaoExternaId = regiao.id;

    const setor = await prisma.setor.create({
      data: {
        descricao: `Setor mov ${sufixo}`.slice(0, 50),
        regiaoId: regiao.id,
      },
    });
    setorExternoId = setor.id;

    const endereco = await prisma.endereco.create({
      data: {
        cep: '14400000',
        logradouro: 'Rua de Outra Região mov',
        numero: '7',
        bairro: 'Centro',
        cidadeId: cidade.id,
      },
    });
    enderecoExternoId = endereco.id;

    return prisma.paroquia.create({
      data: {
        descricao: `Paroquia mov ${sufixo}`.slice(0, 50),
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
    ]);
    prisma = app.get(PrismaService);

    const secretaria = await prisma.user.findUniqueOrThrow({
      where: { email: 'secretaria@admin.com' },
      include: { usuarioParoquias: true },
    });
    paroquiaPropria = { id: secretaria.usuarioParoquias[0].paroquiaId };

    comunidadeOrigem = await prisma.comunidade.findFirstOrThrow({
      where: { paroquiaId: paroquiaPropria.id },
    });
    comunidadeDestino = await prisma.comunidade.findFirstOrThrow({
      where: {
        paroquiaId: paroquiaPropria.id,
        id: { not: comunidadeOrigem.id },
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

    pessoaTransf = await criarPessoa('transf');
    await criarVinculo(pessoaTransf.id, comunidadeOrigem.id);

    pessoaCorrecao = await criarPessoa('correcao');
    await criarVinculo(pessoaCorrecao.id, comunidadeOrigem.id);

    pessoaDefault = await criarPessoa('default');
    await criarVinculo(pessoaDefault.id, comunidadeOrigem.id);

    pessoaReativar = await criarPessoa('reativar');
    await criarVinculo(pessoaReativar.id, comunidadeOrigem.id);
    await criarVinculo(
      pessoaReativar.id,
      comunidadeDestino.id,
      new Date('2020-01-01'),
    );

    casalMarido = await criarPessoa('casal-marido');
    casalMulher = await criarPessoa('casal-mulher');
    await criarVinculo(casalMarido.id, comunidadeOrigem.id);
    await criarVinculo(casalMulher.id, comunidadeOrigem.id);
    await prisma.pessoaCasal.create({
      data: { pessoaMaridoId: casalMarido.id, pessoaMulherId: casalMulher.id },
    });

    pessoaSolo = await criarPessoa('solo');
    conjugeSemVinculo = await criarPessoa('conjuge-sem-vinculo');
    await criarVinculo(pessoaSolo.id, comunidadeOrigem.id);
    await prisma.pessoaCasal.create({
      data: {
        pessoaMaridoId: pessoaSolo.id,
        pessoaMulherId: conjugeSemVinculo.id,
      },
    });

    pessoaOutra = await criarPessoa('outra-regiao');
    await criarVinculo(pessoaOutra.id, comunidadeExterna.id);

    pessoaCasalMisto = await criarPessoa('casal-misto');
    conjugeExterno = await criarPessoa('conjuge-externo');
    await criarVinculo(pessoaCasalMisto.id, comunidadeOrigem.id);
    await criarVinculo(conjugeExterno.id, comunidadeExterna.id);
    await prisma.pessoaCasal.create({
      data: {
        pessoaMaridoId: pessoaCasalMisto.id,
        pessoaMulherId: conjugeExterno.id,
      },
    });

    pessoaSemVinculo = await criarPessoa('idempotente');

    vi.spyOn(
      mockSaoPedroPessoaService,
      'findExternalPessoaByUuid',
    ).mockImplementation((uuid: string) =>
       
      Promise.resolve({
        id: 1,
        externalId: uuid,
        nome: `Pessoa ${uuid}`,
        cpf: '11122233345',
        estadoCivil: 'C',
        situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
        escolaridade: 'ANALFABETO',
        nacionalidade: 'brasileira',
        sexo: 'M',
        conhecidoPor: uuid,
        foto: null,
        ativo: true,
        dataNascimento: new Date('1990-01-01'),
      }) as any,
    );

    tokenSecretaria = await login('secretaria@admin.com');
    tokenCnc = await login('secretaria-cnc@admin.com');
    tokenSemPermissao = await login('ronaldinho@admin.com');
  });

  afterAll(async () => {
    await prisma.pessoa.deleteMany({
      where: { externalId: { startsWith: `m${sufixo}-` } },
    });

    if (comunidadeExterna?.id) {
      await prisma.comunidade.deleteMany({
        where: { paroquiaId: paroquiaExterna.id },
      });
    }
    if (paroquiaExterna?.id) {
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

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 401 | sem autenticacao`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaTransf.id}`)
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 403 | perfil sem permissao`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaTransf.id}`)
      .set('Authorization', `Bearer ${tokenSemPermissao}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 406 | ids nao numericos`, async () => {
    await request(app.getHttpServer())
      .patch(`/${principal}/abc/pessoa/${pessoaTransf.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .expect(406);

    await request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/abc`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .expect(406);
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 400 | motivo invalido nao altera vinculo`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaTransf.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'INVALIDO' });

    expect(response.status).toBe(400);

    const vinculoOrigem = await prisma.comunidadePessoa.findFirstOrThrow({
      where: { pessoaId: pessoaTransf.id, comunidadeId: comunidadeOrigem.id },
    });
    expect(vinculoOrigem.dataSaida).toBeNull();
    const vinculoDestino = await prisma.comunidadePessoa.findFirst({
      where: { pessoaId: pessoaTransf.id, comunidadeId: comunidadeDestino.id },
    });
    expect(vinculoDestino).toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 404 | comunidade de destino inexistente`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/999999/pessoa/${pessoaTransf.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Comunidade' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 404 | pessoa inexistente`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/999999`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .expect(404)
      .expect((res) => {
        expect(res.body.message).toBe(
          `O registro de 'Pessoa' não foi encontrado.`,
        );
        expect(res.body.statusCode).toBe(404);
      });
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 403 | pessoa fora do escopo`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaOutra.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 403 | comunidade de destino fora do escopo`, () => {
    return request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeExterna.id}/pessoa/${pessoaTransf.id}`)
      .set('Authorization', `Bearer ${tokenCnc}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.statusCode).toBe(403);
      });
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 403 | conjuge fora do escopo nao move ninguem`, async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/${principal}/${comunidadeDestino.id}/pessoa/${pessoaCasalMisto.id}`,
      )
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'TRANSFERENCIA' });

    expect(response.status).toBe(403);

    const vinculoPessoa = await prisma.comunidadePessoa.findFirstOrThrow({
      where: {
        pessoaId: pessoaCasalMisto.id,
        comunidadeId: comunidadeOrigem.id,
      },
    });
    expect(vinculoPessoa.dataSaida).toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | TRANSFERENCIA encerra origem e cria destino`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaTransf.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'TRANSFERENCIA' });

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(comunidadeDestino.id);

    const vinculoOrigem = await prisma.comunidadePessoa.findFirstOrThrow({
      where: { pessoaId: pessoaTransf.id, comunidadeId: comunidadeOrigem.id },
    });
    expect(vinculoOrigem.dataSaida).not.toBeNull();

    const vinculoDestino = await prisma.comunidadePessoa.findFirstOrThrow({
      where: { pessoaId: pessoaTransf.id, comunidadeId: comunidadeDestino.id },
    });
    expect(vinculoDestino.dataSaida).toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | CORRECAO_CADASTRO remove origem sem historico`, async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/${principal}/${comunidadeDestino.id}/pessoa/${pessoaCorrecao.id}`,
      )
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'CORRECAO_CADASTRO' });

    expect(response.status).toBe(200);

    const vinculoOrigem = await prisma.comunidadePessoa.findFirst({
      where: { pessoaId: pessoaCorrecao.id, comunidadeId: comunidadeOrigem.id },
    });
    expect(vinculoOrigem).toBeNull();

    const vinculoDestino = await prisma.comunidadePessoa.findFirstOrThrow({
      where: {
        pessoaId: pessoaCorrecao.id,
        comunidadeId: comunidadeDestino.id,
      },
    });
    expect(vinculoDestino.dataSaida).toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | motivo ausente assume TRANSFERENCIA`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaDefault.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`);

    expect(response.status).toBe(200);

    const vinculoOrigem = await prisma.comunidadePessoa.findFirstOrThrow({
      where: { pessoaId: pessoaDefault.id, comunidadeId: comunidadeOrigem.id },
    });
    expect(vinculoOrigem.dataSaida).not.toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | reativa vinculo encerrado no destino`, async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/${principal}/${comunidadeDestino.id}/pessoa/${pessoaReativar.id}`,
      )
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'TRANSFERENCIA' });

    expect(response.status).toBe(200);

    const vinculosDestino = await prisma.comunidadePessoa.findMany({
      where: {
        pessoaId: pessoaReativar.id,
        comunidadeId: comunidadeDestino.id,
      },
    });
    expect(vinculosDestino).toHaveLength(1);
    expect(vinculosDestino[0].dataSaida).toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | move o conjuge vinculado junto`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${casalMarido.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'TRANSFERENCIA' });

    expect(response.status).toBe(200);

    const vinculoMaridoDestino = await prisma.comunidadePessoa.findFirstOrThrow(
      {
        where: {
          pessoaId: casalMarido.id,
          comunidadeId: comunidadeDestino.id,
        },
      },
    );
    expect(vinculoMaridoDestino.dataSaida).toBeNull();

    const vinculoMulherDestino = await prisma.comunidadePessoa.findFirstOrThrow(
      {
        where: {
          pessoaId: casalMulher.id,
          comunidadeId: comunidadeDestino.id,
        },
      },
    );
    expect(vinculoMulherDestino.dataSaida).toBeNull();

    const vinculoMulherOrigem = await prisma.comunidadePessoa.findFirstOrThrow({
      where: { pessoaId: casalMulher.id, comunidadeId: comunidadeOrigem.id },
    });
    expect(vinculoMulherOrigem.dataSaida).not.toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | nao adiciona conjuge sem vinculo ativo`, async () => {
    const response = await request(app.getHttpServer())
      .patch(`/${principal}/${comunidadeDestino.id}/pessoa/${pessoaSolo.id}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'TRANSFERENCIA' });

    expect(response.status).toBe(200);

    const vinculoConjuge = await prisma.comunidadePessoa.findFirst({
      where: {
        pessoaId: conjugeSemVinculo.id,
        comunidadeId: comunidadeDestino.id,
      },
    });
    expect(vinculoConjuge).toBeNull();
  });

  it(`/${principal}/:idDestino/pessoa/:pessoaId (PATCH) - 200 | pessoa sem vinculo ativo e vinculada ao destino`, async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/${principal}/${comunidadeDestino.id}/pessoa/${pessoaSemVinculo.id}`,
      )
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .send({ motivo: 'TRANSFERENCIA' });

    expect(response.status).toBe(200);

    const vinculoDestino = await prisma.comunidadePessoa.findFirstOrThrow({
      where: {
        pessoaId: pessoaSemVinculo.id,
        comunidadeId: comunidadeDestino.id,
      },
    });
    expect(vinculoDestino.dataSaida).toBeNull();
  });
});
