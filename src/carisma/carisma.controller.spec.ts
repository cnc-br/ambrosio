import { Test, TestingModule } from '@nestjs/testing';
import { CarismaController } from './carisma.controller.js';
import { CarismaService } from './carisma.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { PessoaService } from 'src/pessoa/pessoa.service.js';
import { PessoaRepository } from 'src/pessoa/repositories/pessoa.repository.js';
import { PessoaCasalRepository } from 'src/pessoa/repositories/pessoa-casal.repository.js';
import { PessoaVisitanteRepository } from 'src/pessoa/repositories/pessoa-visitante.repository.js';
import { BispoRepository } from 'src/pessoa/repositories/bispo.repository.js';
import { PresbiteroRepository } from 'src/pessoa/repositories/presbitero.repository.js';
import { ComunidadeService } from 'src/comunidade/comunidade.service.js';
import { SituacaoReligiosaService } from 'src/configuracoes/situacao-religiosa/situacao-religiosa.service.js';
import { SaoPedroAuthService } from 'src/external/sao-pedro/sao-pedro-auth.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { HttpModule } from '@nestjs/axios';
import { JwtService } from '@nestjs/jwt';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';

describe('CarismaController', () => {
  let controller: CarismaController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CarismaController],
      providers: [
        CarismaService,
        CaslAbilityService,
        PrismaService,
        PessoaService,
        { provide: PessoaRepository, useValue: {} },
        { provide: PessoaCasalRepository, useValue: {} },
        { provide: PessoaVisitanteRepository, useValue: {} },
        { provide: BispoRepository, useValue: {} },
        { provide: PresbiteroRepository, useValue: {} },
        { provide: ComunidadeService, useValue: {} },
        SituacaoReligiosaService,
        SaoPedroAuthService,
        SaoPedroPessoaService,
        SaoPedroContatoService,
        JwtService
      ],
      imports: [HttpModule],
    }).compile();

    controller = await module.resolve<CarismaController>(CarismaController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
