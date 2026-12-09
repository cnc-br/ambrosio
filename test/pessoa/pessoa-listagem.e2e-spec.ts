import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { setupTestModule } from '../test-setup.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';
import { PrismaService } from 'src/prisma.service.js';
import {
  mockSaoPedroPessoaService,
  mockSaoPedroContatoService,
} from '../mocks/sao-pedro-api-mock.js';

describe('PessoaListagem (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'pessoa';

  let token = '';
  let pessoaId = 0;
  let visitanteAtivoId = 0;
  let bispoId = 0;
  let presbiteroId = 0;
  let externalId = '';
  let cpf = '';
  let nomePessoa = '';
  let nomeVisitanteAtivo = '';
  let nomeVisitanteInativo = '';
  let nomeBispo = '';
  let nomePresbitero = '';
  let nomeBispoVinculado = '';
  let nomePresbiteroVinculado = '';
  let paroquiaVisitanteId = 0;
  let dioceseVisitanteId = 0;

  const externalPessoaMock = (
    externalIdMock: string,
    nome: string,
    cpfMock: string,
  ) => ({
    id: 1,
    externalId: externalIdMock,
    nome,
    cpf: cpfMock,
    estadoCivil: 'SOLTEIRO',
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
    escolaridade: 'ANALFABETO',
    nacionalidade: 'brasileira',
    sexo: 'F',
    conhecidoPor: nome,
    foto: null,
    ativo: true,
    dataNascimento: new Date('1990-01-01'),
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

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@admin.com', password: 'admin' });
    token = login.body.data.access_token;

    const sufixo = Date.now();
    externalId = `e2e-listagem-${sufixo}`;
    cpf = '52998224725';
    nomePessoa = `Pessoa Listagem ${sufixo}`;
    nomeVisitanteAtivo = `Padre Listagem ${sufixo}`;
    nomeVisitanteInativo = `Bispo Inativo ${sufixo}`;
    nomeBispo = `Dom Bispo ${sufixo}`;
    nomePresbitero = `Padre Presbitero ${sufixo}`;
    nomeBispoVinculado = `Dom Vinculado ${sufixo}`;
    nomePresbiteroVinculado = `Padre Vinculado ${sufixo}`;

    const external = externalPessoaMock(externalId, nomePessoa, cpf);
    mockSaoPedroPessoaService.findAllPessoas.mockResolvedValue([external]);
    mockSaoPedroPessoaService.getExternalPessoaByCpf.mockResolvedValue(
      external,
    );
    mockSaoPedroPessoaService.findExternalPessoaByUuid.mockResolvedValue(
      external,
    );

    const pessoa = await prisma.pessoa.create({
      data: {
        externalId,
        situacaoReligiosaId: 1,
        createdAt: new Date('2099-01-01T00:00:00.000Z'),
      },
    });
    pessoaId = pessoa.id;

    const paroquia = await prisma.paroquia.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    paroquiaVisitanteId = paroquia.id;

    const diocese = await prisma.diocese.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    dioceseVisitanteId = diocese.id;

    const visitanteAtivo = await prisma.pessoaVisitante.create({
      data: {
        nome: nomeVisitanteAtivo,
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        paroquiaId: paroquiaVisitanteId,
        createdAt: new Date('2099-01-02T00:00:00.000Z'),
      },
    });
    visitanteAtivoId = visitanteAtivo.id;

    await prisma.pessoaVisitante.create({
      data: {
        nome: nomeVisitanteInativo,
        descricao: 'Diocese de Campinas',
        tipo: 'BISPO',
        dioceseId: dioceseVisitanteId,
        ativo: false,
        createdAt: new Date('2099-01-07T00:00:00.000Z'),
      },
    });

    const bispo = await prisma.bispo.create({
      data: {
        nome: nomeBispo,
        tituloEclesial: 'BISPO',
        funcaoNaDiocese: 'Bispo auxiliar',
        dioceseId: dioceseVisitanteId,
        createdAt: new Date('2099-01-03T00:00:00.000Z'),
      },
    });
    bispoId = bispo.id;

    const presbitero = await prisma.presbitero.create({
      data: {
        nome: nomePresbitero,
        nomeConhecido: 'Padre Presbitero',
        funcaoParoquial: 'PAROCO',
        paroquiaId: paroquiaVisitanteId,
        createdAt: new Date('2099-01-04T00:00:00.000Z'),
      },
    });
    presbiteroId = presbitero.id;

    await prisma.bispo.create({
      data: {
        nome: nomeBispoVinculado,
        pessoaId,
        dioceseId: dioceseVisitanteId,
        createdAt: new Date('2099-01-05T00:00:00.000Z'),
      },
    });

    await prisma.presbitero.create({
      data: {
        nome: nomePresbiteroVinculado,
        pessoaId,
        paroquiaId: paroquiaVisitanteId,
        createdAt: new Date('2099-01-06T00:00:00.000Z'),
      },
    });
  });

  afterAll(async () => {
    await prisma.bispo.deleteMany();
    await prisma.presbitero.deleteMany();
    await prisma.pessoaVisitante.deleteMany();
    await prisma.pessoa.deleteMany({ where: { id: pessoaId } });
    await app.close();
  });

  it(`/${principal} (GET) - 200 | lista pessoas, visitantes, bispos e presbiteros com origem`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}?page=1&limit=10`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);

    const itemVisitante = response.body.data.find(
      (item: { origem: string; nome?: string }) =>
        item.origem === 'PESSOA_VISITANTE' &&
        item.nome === nomeVisitanteAtivo,
    );
    const itemBispo = response.body.data.find(
      (item: { origem: string; nome?: string }) =>
        item.origem === 'BISPO' && item.nome === nomeBispo,
    );
    const itemPresbitero = response.body.data.find(
      (item: { origem: string; nome?: string }) =>
        item.origem === 'PRESBITERO' && item.nome === nomePresbitero,
    );
    const itemPessoa = response.body.data.find(
      (item: { origem: string; id: number }) =>
        item.origem === 'PESSOA' && item.id === pessoaId,
    );

    expect(itemVisitante).toEqual(
      expect.objectContaining({
        id: visitanteAtivoId,
        nome: nomeVisitanteAtivo,
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        ativo: true,
        paroquia: expect.objectContaining({
          id: paroquiaVisitanteId,
          endereco: expect.objectContaining({ id: expect.any(Number) }),
        }),
        origem: 'PESSOA_VISITANTE',
      }),
    );
    expect(itemVisitante).not.toHaveProperty('paroquiaId');
    expect(itemVisitante).not.toHaveProperty('dioceseId');
    expect(itemBispo).toEqual(
      expect.objectContaining({
        id: bispoId,
        nome: nomeBispo,
        tituloEclesial: 'BISPO',
        funcaoNaDiocese: 'Bispo auxiliar',
        diocese: expect.objectContaining({ id: dioceseVisitanteId }),
        origem: 'BISPO',
      }),
    );
    expect(itemBispo).not.toHaveProperty('dioceseId');
    expect(itemBispo).not.toHaveProperty('pessoaId');
    expect(itemPresbitero).toEqual(
      expect.objectContaining({
        id: presbiteroId,
        nome: nomePresbitero,
        nomeConhecido: 'Padre Presbitero',
        funcaoParoquial: 'PAROCO',
        paroquia: expect.objectContaining({ id: paroquiaVisitanteId }),
        origem: 'PRESBITERO',
      }),
    );
    expect(itemPresbitero).not.toHaveProperty('paroquiaId');
    expect(itemPresbitero).not.toHaveProperty('pessoaId');
    expect(itemPessoa).toEqual(
      expect.objectContaining({
        id: pessoaId,
        nome: nomePessoa,
        origem: 'PESSOA',
      }),
    );
  });

  it(`/${principal} (GET) - 200 | visitante inativo e clero vinculado nao aparecem`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}?page=1&limit=50`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    const nomes = response.body.data.map((item: { nome?: string }) => item.nome);
    expect(nomes).not.toContain(nomeVisitanteInativo);
    expect(nomes).not.toContain(nomeBispoVinculado);
    expect(nomes).not.toContain(nomePresbiteroVinculado);
  });

  it(`/${principal} (GET) - 200 | paginacao unificada por createdAt`, async () => {
    const primeiraPagina = await request(app.getHttpServer())
      .get(`/${principal}?page=1&limit=1`)
      .set('Authorization', `Bearer ${token}`);
    const segundaPagina = await request(app.getHttpServer())
      .get(`/${principal}?page=2&limit=1`)
      .set('Authorization', `Bearer ${token}`);

    expect(primeiraPagina.status).toBe(200);
    expect(segundaPagina.status).toBe(200);
    expect(primeiraPagina.body.data).toHaveLength(1);
    expect(segundaPagina.body.data).toHaveLength(1);
    expect(primeiraPagina.body.data[0]).toEqual(
      expect.objectContaining({
        id: presbiteroId,
        origem: 'PRESBITERO',
      }),
    );
    expect(segundaPagina.body.data[0]).toEqual(
      expect.objectContaining({ id: bispoId, origem: 'BISPO' }),
    );
  });

  it(`/${principal} (GET) - 200 | filtro por cpf nao retorna clero nem visitantes`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}?cpf=${cpf}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(
      expect.objectContaining({ id: pessoaId, origem: 'PESSOA' }),
    );
    expect(response.body.data.origem).not.toBe('PESSOA_VISITANTE');
  });

  it(`/${principal} (GET) - 200 | filtro por externalId nao retorna clero nem visitantes`, async () => {
    const response = await request(app.getHttpServer())
      .get(`/${principal}?externalId=${externalId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(
      expect.objectContaining({ id: pessoaId, origem: 'PESSOA' }),
    );
    expect(response.body.data.origem).not.toBe('PESSOA_VISITANTE');
  });
});
