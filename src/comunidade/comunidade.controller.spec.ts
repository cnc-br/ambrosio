import { Test, TestingModule } from '@nestjs/testing';
import { ComunidadeController } from './comunidade.controller.js';
import { PrismaService } from 'src/prisma.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { ParoquiaService } from 'src/paroquia/paroquia.service.js';
import { DioceseService } from 'src/diocese/diocese.service.js';
import { EnderecoService } from 'src/endereco/endereco.service.js';
import { SetorService } from 'src/mapa/setor/setor.service.js';
import { RegiaoService } from 'src/mapa/regiao/regiao.service.js';
import { MacroRegiaoService } from 'src/mapa/macro-regiao/macro-regiao.service.js';
import { TipoDioceseService } from 'src/configuracoes/tipo-diocese/tipo-diocese.service.js';
import { CidadeService } from 'src/configuracoes/cidade/cidade.service.js';
import { EstadoService } from 'src/configuracoes/estado/estado.service.js';
import { PaisService } from 'src/configuracoes/pais/pais.service.js';
import { HttpModule } from '@nestjs/axios';
import { JwtService } from '@nestjs/jwt';
import { EtapaComunidadeService } from './etapa/etapa-comunidade.service.js';
import { HistoricoService } from './historico/historico.service.js';
import { ComunidadeService } from './comunidade.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { MotivoMovimentacao } from './dto/mover-pessoa.dto.js';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';

describe('ComunidadeController', () => {
  let controller: ComunidadeController;
  let prismaService: PrismaService;
  let enderecoService: EnderecoService;
  let abilityService: CaslAbilityService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ComunidadeController],
      imports: [HttpModule],
      providers: [
        ComunidadeService,
        PrismaService,
        CaslAbilityService,
        ParoquiaService,
        SetorService,
        RegiaoService,
        MacroRegiaoService,
        EtapaComunidadeService,
        DioceseService,
        EnderecoService,
        TipoDioceseService,
        CidadeService,
        HistoricoService,
        EstadoService,
        PaisService,
        JwtService,
        {
          provide: SaoPedroPessoaService,
          useValue: { findExternalPessoaByUuid: vi.fn() },
        },
      ],
    }).compile();

    controller =
      await module.resolve<ComunidadeController>(ComunidadeController);
    prismaService = module.get<PrismaService>(PrismaService);
    enderecoService = module.get<EnderecoService>(EnderecoService);
    abilityService =
      await module.resolve<CaslAbilityService>(CaslAbilityService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(prismaService).toBeDefined();
    expect(abilityService).toBeDefined();
    expect(enderecoService).toBeDefined();
  });

  describe('moverPessoa', () => {
    const criarControllerComMock = (moverPessoa: ReturnType<typeof vi.fn>) =>
      new ComunidadeController({
        moverPessoa,
      } as unknown as ComunidadeService);

    it('delega ao service assumindo TRANSFERENCIA quando o motivo é ausente', () => {
      const moverPessoa = vi.fn().mockResolvedValue({ id: 9 });
      const controllerComMock = criarControllerComMock(moverPessoa);

      controllerComMock.moverPessoa(9, 2, {}, 'usuario-1');

      expect(moverPessoa).toHaveBeenCalledWith(
        9,
        2,
        MotivoMovimentacao.TRANSFERENCIA,
        'usuario-1',
      );
    });

    it('repassa o motivo informado', () => {
      const moverPessoa = vi.fn().mockResolvedValue({ id: 9 });
      const controllerComMock = criarControllerComMock(moverPessoa);

      controllerComMock.moverPessoa(
        9,
        2,
        { motivo: MotivoMovimentacao.CORRECAO_CADASTRO },
        'usuario-1',
      );

      expect(moverPessoa).toHaveBeenCalledWith(
        9,
        2,
        MotivoMovimentacao.CORRECAO_CADASTRO,
        'usuario-1',
      );
    });

    it('expõe a rota PATCH :idDestino/pessoa/:pessoaId', () => {
      const moverPessoa = vi.fn();
      const controllerComMock = criarControllerComMock(moverPessoa);

      const path = Reflect.getMetadata(PATH_METADATA, controllerComMock.moverPessoa);
      const method = Reflect.getMetadata(METHOD_METADATA, controllerComMock.moverPessoa);

      expect(path).toBe(':idDestino/pessoa/:pessoaId');
      expect(method).toBe(RequestMethod.PATCH);
    });
  });
});
