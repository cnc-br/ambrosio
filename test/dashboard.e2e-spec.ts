import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { faker } from '@faker-js/faker/locale/pt_BR';
import { ParteEtapaEnum } from 'neocatecumenal';
import { DashboardIndicadoresDto } from 'src/dashboard/dto/dashboard-response.dto.js';
import { DashboardService } from 'src/dashboard/dashboard.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { setupTestModule } from './test-setup.js';

describe('DashboardController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const principal = 'dashboard';

  let tokenAdmin = '';
  let tokenSemPermissao = '';
  let tokenSecretaria = '';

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
    tokenSemPermissao = await login('ronaldinho@admin.com');
    tokenSecretaria = await login('secretaria@admin.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it(`/${principal} (GET) - 401 | nao pode ver indicadores sem autenticacao`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid or missing token');
        expect(res.body.error).toBe('Unauthorized');
        expect(res.body.statusCode).toBe(401);
      });
  });

  it(`/${principal} (GET) - 403 | nao pode ver indicadores com perfil nao identificado`, () => {
    return request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSemPermissao}`)
      .expect(403)
      .expect((res) => {
        expect(res.body.message).toBe(
          'Você não tem permissão para acessar o dashboard.',
        );
        expect(res.body.error).toBe('Forbidden');
        expect(res.body.statusCode).toBe(403);
        expect(res.body.data).toBeUndefined();
      });
  });

  it(`/${principal} (GET) - 200 | deve retornar indicadores no envelope padrao`, async () => {
    const res = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    expect(res.body.server).toContain('/dashboard');
    expect(res.body.total).toBe(1);
    expect(res.body.page).toBe(1);
    expect(res.body.limit).toBe(1);

    const indicadores = res.body.data;
    expect(indicadores.pessoas).toEqual({
      total: expect.any(Number),
      ativas: expect.any(Number),
      inativas: expect.any(Number),
    });
    expect(indicadores.pessoas.total).toBe(
      indicadores.pessoas.ativas + indicadores.pessoas.inativas,
    );
    expect(indicadores.paroquias).toEqual(expect.any(Number));
    expect(indicadores.dioceses).toEqual(expect.any(Number));
    expect(indicadores.comunidades).toEqual(expect.any(Number));
    const somaMembros = await prisma.comunidade.aggregate({
      _sum: { quantidadeMembros: true },
    });
    expect(indicadores.membros).toBe(somaMembros._sum.quantidadeMembros ?? 0);
    expect(indicadores.equipes).toEqual(expect.any(Number));
    expect(indicadores.carismas).toEqual({
      total: expect.any(Number),
      vinculos: expect.any(Number),
    });
    expect(indicadores.usuarios.total).toEqual(expect.any(Number));
    expect(Object.keys(indicadores.usuarios.porPapel)).toEqual([
      'ADMIN',
      'CATEQUISTA_NACIONAL',
      'CATEQUISTA_GRANDE_REGIAO',
      'CATEQUISTA_REGIAO',
      'CATEQUISTA_SETOR',
      'CATEQUISTA_PAROQUIA',
      'SECRETARIA_CNC',
      'SECRETARIA_PAROQUIA',
      'NAO_IDENTIFICADO',
    ]);
    expect(
      Object.values(indicadores.usuarios.porPapel).every(
        (quantidade) => typeof quantidade === 'number',
      ),
    ).toBe(true);
    expect(Object.keys(indicadores.parteEtapa)).toEqual([
      'PRE_CATECUMENATO',
      'CATECUMENATO',
      'ELEICAO',
    ]);
    expect(indicadores.parteEtapa).toEqual({
      PRE_CATECUMENATO: expect.any(Number),
      CATECUMENATO: expect.any(Number),
      ELEICAO: expect.any(Number),
    });
  });

  it(`/${principal} (GET) - 200 | nao deve expor dados pessoais`, async () => {
    const res = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    const corpo = JSON.stringify(res.body);
    expect(corpo).not.toContain('cpf');
    expect(corpo).not.toContain('nome');
    expect(corpo).not.toContain('email');
    expect(corpo).not.toContain('whatsapp');
    expect(corpo).not.toContain('cadastradoPorId');
    expect(corpo).not.toContain('atualizadoPorId');
  });

  it(`/${principal} (GET) - 200 | deve retornar os mesmos totais para admin e secretaria`, async () => {
    const resAdmin = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    const resSecretaria = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenSecretaria}`)
      .expect(200);

    expect(resSecretaria.body.data).toEqual(resAdmin.body.data);
    expect(resSecretaria.body.data.membros).toBe(resAdmin.body.data.membros);
    expect(resSecretaria.body.data.parteEtapa).toEqual(
      resAdmin.body.data.parteEtapa,
    );
  });

  it(`/${principal} (GET) - 200 | conta comunidades por parte da última etapa cadastrada`, async () => {
    // O DashboardService cacheia por 60s; força a limpeza para validar os dados criados.
    type DashboardServiceComCache = DashboardService & {
      cache: DashboardIndicadoresDto | null;
      cacheExpiresAt: number;
    };
    const dashboardService = app.get(
      DashboardService,
    ) as DashboardServiceComCache;
    const limparCache = () => {
      dashboardService.cache = null;
      dashboardService.cacheExpiresAt = 0;
    };

    limparCache();
    const baselineRes = await request(app.getHttpServer())
      .get(`/${principal}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
    const baseline = baselineRes.body.data as {
      comunidades: number;
      parteEtapa: Record<string, number>;
    };

    const paroquiaId = 1;
    const numerosUsados = await prisma.comunidade.findMany({
      where: { paroquiaId },
      select: { numeroDaComunidade: true },
    });
    const numeroLivre = () => {
      let numero = 5000;
      while (
        numerosUsados.some((c) => c.numeroDaComunidade === numero)
      ) {
        numero += 1;
      }
      numerosUsados.push({ numeroDaComunidade: numero });
      return numero;
    };

    const etapaIds: number[] = [];
    const comunidadeIds: number[] = [];
    try {
      const criarEtapa = (parteEtapa: ParteEtapaEnum) =>
        prisma.etapa.create({
          data: {
            descricao: `dashboard e2e partes ${faker.lorem.words(2)}`,
            parteEtapa,
          },
        });

      const etapaPre = await criarEtapa(ParteEtapaEnum.PRE_CATECUMENATO);
      const etapaCat = await criarEtapa(ParteEtapaEnum.CATECUMENATO);
      const etapaEleicao = await criarEtapa(ParteEtapaEnum.ELEICAO);
      etapaIds.push(etapaPre.id, etapaCat.id, etapaEleicao.id);

      const criarComunidade = () =>
        prisma.comunidade.create({
          data: {
            numeroDaComunidade: numeroLivre(),
            quantidadeMembros: 10,
            paroquiaId,
          },
        });

      // 1 comunidade em cada parte e 1 comunidade sem etapa não contada.
      const [comunidadePre, comunidadeCat, comunidadeEleicao, semEtapa] =
        await Promise.all([
          criarComunidade(),
          criarComunidade(),
          criarComunidade(),
          criarComunidade(),
        ]);
      comunidadeIds.push(
        comunidadePre.id,
        comunidadeCat.id,
        comunidadeEleicao.id,
        semEtapa.id,
      );

      // Comunidade com duas etapas: prevalece a última cadastrada (ELEICAO).
      const comunidadeComHistorico = await criarComunidade();
      comunidadeIds.push(comunidadeComHistorico.id);
      await prisma.comunidadeEtapa.create({
        data: { comunidadeId: comunidadeComHistorico.id, etapaId: etapaPre.id },
      });
      await prisma.comunidadeEtapa.create({
        data: {
          comunidadeId: comunidadeComHistorico.id,
          etapaId: etapaEleicao.id,
        },
      });

      await prisma.comunidadeEtapa.create({
        data: { comunidadeId: comunidadePre.id, etapaId: etapaPre.id },
      });
      await prisma.comunidadeEtapa.create({
        data: { comunidadeId: comunidadeCat.id, etapaId: etapaCat.id },
      });
      await prisma.comunidadeEtapa.create({
        data: { comunidadeId: comunidadeEleicao.id, etapaId: etapaEleicao.id },
      });

      limparCache();
      const res = await request(app.getHttpServer())
        .get(`/${principal}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      const indicadores = res.body.data as {
        comunidades: number;
        parteEtapa: Record<string, number>;
      };
      expect(indicadores.comunidades).toBe(baseline.comunidades + 5);
      expect(indicadores.parteEtapa).toEqual({
        PRE_CATECUMENATO: baseline.parteEtapa.PRE_CATECUMENATO + 1,
        CATECUMENATO: baseline.parteEtapa.CATECUMENATO + 1,
        ELEICAO: baseline.parteEtapa.ELEICAO + 2,
      });
    } finally {
      if (comunidadeIds.length > 0) {
        await prisma.comunidade.deleteMany({
          where: { id: { in: comunidadeIds } },
        });
      }
      if (etapaIds.length > 0) {
        await prisma.etapa.deleteMany({
          where: { id: { in: etapaIds } },
        });
      }
    }
  });
});
