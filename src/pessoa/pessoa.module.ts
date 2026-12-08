import { EscolaridadeModule } from './../configuracoes/escolaridade/escolaridade.module.js';
import { Module } from '@nestjs/common';
import { PessoaService } from './pessoa.service.js';
import { PessoaController } from './pessoa.controller.js';
import { EnderecoModule } from 'src/endereco/endereco.module.js';
import { SituacaoReligiosaModule } from 'src/configuracoes/situacao-religiosa/situacao-religiosa.module.js';
import { SaoPedroModule } from 'src/external/sao-pedro/sao-pedro.module.js';
import { ComunidadeModule } from 'src/comunidade/comunidade.module.js';
import { CasalService } from './casal/casal.service.js';
import { ContatoService } from './contato/contato.service.js';
import { PessoaRepository } from './repositories/pessoa.repository.js';
import { PessoaCasalRepository } from './repositories/pessoa-casal.repository.js';
import { PessoaVisitanteController } from './visitante/pessoa-visitante.controller.js';
import { PessoaVisitanteService } from './visitante/pessoa-visitante.service.js';
import { PessoaVisitanteRepository } from './repositories/pessoa-visitante.repository.js';
import { BispoController } from './bispo/bispo.controller.js';
import { BispoService } from './bispo/bispo.service.js';
import { BispoRepository } from './repositories/bispo.repository.js';
import { PresbiteroController } from './presbitero/presbitero.controller.js';
import { PresbiteroService } from './presbitero/presbitero.service.js';
import { PresbiteroRepository } from './repositories/presbitero.repository.js';

@Module({
  controllers: [
    PessoaController,
    PessoaVisitanteController,
    BispoController,
    PresbiteroController,
  ],
  providers: [
    PessoaService,
    CasalService,
    ContatoService,
    PessoaRepository,
    PessoaCasalRepository,
    PessoaVisitanteService,
    PessoaVisitanteRepository,
    BispoService,
    BispoRepository,
    PresbiteroService,
    PresbiteroRepository,
  ],
  exports: [PessoaService],
  imports: [
    EscolaridadeModule,
    SituacaoReligiosaModule,
    EnderecoModule,
    SaoPedroModule,
    ComunidadeModule,
  ],
})
export class PessoaModule {}
