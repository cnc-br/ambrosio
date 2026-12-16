import { HttpException, Injectable } from '@nestjs/common';
import { accessibleBy } from '@casl/prisma';
import { EstadoCivilEnum, Pessoa } from 'neocatecumenal';
import { BaseService } from 'src/commons/base.service.js';
import { SEXO_ENUM } from 'src/commons/enums/enums.js';
import { Prisma } from 'src/prisma/generated-client.js';
import { CreateCasalDto } from '../dto/create-casal.dto.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import {
  CaslAbilityService,
  pessoaNoEscopoDeParoquia,
} from 'src/casl/casl-ability/casl-ability.service.js';
import { serializePessoasListResponse } from '../pessoa.serializer.js';
import { ComunidadeService } from 'src/comunidade/comunidade.service.js';
import { PessoaService } from '../pessoa.service.js';
import { PessoaRepository } from '../repositories/pessoa.repository.js';
import { PessoaCasalRepository } from '../repositories/pessoa-casal.repository.js';

@Injectable()
export class CasalService extends BaseService {
  constructor(
    private readonly pessoaRepository: PessoaRepository,
    private readonly pessoaCasalRepository: PessoaCasalRepository,
    private readonly saoPedroPessoaService: SaoPedroPessoaService,
    private readonly comunidadeService: ComunidadeService,
    private readonly pessoaService: PessoaService,
    abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async createCasal(createCasalDto: CreateCasalDto, userId?: string) {
    this.validateCreateAbility('pessoa');
    const pessoaId = createCasalDto.pessoaId;
    const conjugeId = createCasalDto.conjugeId;

    await Promise.all([
      this.pessoaService.validarPessoaDentroDoEscopoDeAtualizacao(pessoaId),
      this.pessoaService.validarPessoaDentroDoEscopoDeAtualizacao(conjugeId),
    ]);

    const [pessoa, conjuge] = await Promise.all([
      this.pessoaRepository.findUniqueOrThrowPorId(pessoaId),
      this.pessoaRepository.findUniqueOrThrowPorId(conjugeId),
    ]);

    const [pessoaExternal, conjugeExternal] = await Promise.all([
      this.saoPedroPessoaService.findExternalPessoaByUuid(pessoa.externalId),
      this.saoPedroPessoaService.findExternalPessoaByUuid(conjuge.externalId),
    ]);

    await this.validateMarriageEligibility(
      pessoaExternal,
      conjugeExternal,
      pessoa.id,
      conjuge.id,
    );

    let pessoaMaridoId: number;
    let pessoaMulherId: number;

    if (pessoaExternal.sexo === SEXO_ENUM.MASCULINO.substring(0, 1)) {
      pessoaMaridoId = pessoa.id;
      pessoaMulherId = conjuge.id;
    } else if (pessoaExternal.sexo === SEXO_ENUM.FEMININO.substring(0, 1)) {
      pessoaMaridoId = conjuge.id;
      pessoaMulherId = pessoa.id;
    } else {
      this.logger.error(
        `Sexo inválido para pessoa ID ${pessoa.id} ou conjuge ID ${conjuge.id}`,
      );
      throw new HttpException(
        'Marido ou esposa esta com os sexo (F ou M) cadastrado de forma errada. Verificar.',
        400,
      );
    }

    const [comunidadesPessoa, comunidadesConjuge] = await Promise.all([
      this.comunidadeService.findComunidadesAtivasPorPessoaId(pessoa.id),
      this.comunidadeService.findComunidadesAtivasPorPessoaId(conjuge.id),
    ]);
    this.validarMesmaComunidade(comunidadesPessoa, comunidadesConjuge);

    const casal = await this.pessoaCasalRepository.create({
      pessoaMaridoId,
      pessoaMulherId,
      cadastradoPorId: userId ?? null,
      atualizadoPorId: userId ?? null,
    });

    await this.juntarCasalNaMesmaComunidade(
      pessoa.id,
      conjuge.id,
      comunidadesPessoa,
      comunidadesConjuge,
    );
    return casal;
  }

  async findAllBySexoEstadoCivilCasado(sexo: string) {
    this.validateReadAbility('pessoa');

    // Função para buscar todas as pessoas com estado civil casado que não estão vinculadas como marido e mulher
    const param = sexo === 'M' ? SEXO_ENUM.MASCULINO : SEXO_ENUM.FEMININO;
    const externalPessoas =
      await this.saoPedroPessoaService.getExternalPessoasEstadoCivilCasado(
        param,
      );

    if (externalPessoas.length === 0) {
      return [];
    }

    const externalIds = externalPessoas.map((pessoa) => pessoa.externalId);

    // Escopo de pessoas do perfil: paróquias do usuário (ou paróquias dos
    // setores das regiões vinculadas) somadas às pessoas sem vínculo ativo
    // com comunidade, cuja paróquia é desconhecida. `ADMIN` fica irrestrito.
    const { ability } = this.abilityService;
    const escopoPessoa: Prisma.pessoaWhereInput = ability.can('manage', 'all')
      ? {}
      : (pessoaNoEscopoDeParoquia(
          accessibleBy(ability, 'read').paroquia,
        ) as Prisma.pessoaWhereInput);

    const pessoas = await this.pessoaRepository.findManyElegiveisCasal({
      where: {
        externalId: {
          in: externalIds,
        },
        AND: [
          {
            casamentosComoMarido: {
              none: {},
            },
          },
          {
            casamentosComoMulher: {
              none: {},
            },
          },
          escopoPessoa,
        ],
      },
    });
    return serializePessoasListResponse(pessoas, externalPessoas, undefined);
  }

  /**
   * Só permite unir pessoas que compartilham ao menos uma comunidade ativa.
   * Pessoas sem comunidade não conflitam: serão vinculadas à comunidade do
   * cônjuge em `juntarCasalNaMesmaComunidade`.
   */
  private validarMesmaComunidade(
    comunidadesPessoa: number[],
    comunidadesConjuge: number[],
  ) {
    if (comunidadesPessoa.length === 0 || comunidadesConjuge.length === 0) {
      return;
    }

    const compartilhamComunidade = comunidadesPessoa.some((comunidadeId) =>
      comunidadesConjuge.includes(comunidadeId),
    );

    if (!compartilhamComunidade) {
      throw new HttpException(
        'Não é possível unir o casal: as pessoas estão em comunidades diferentes.',
        400,
      );
    }
  }

  private async juntarCasalNaMesmaComunidade(
    pessoaId: number,
    conjugeId: number,
    comunidadesPessoa: number[],
    comunidadesConjuge: number[],
  ) {
    if (comunidadesPessoa.length > 0 && comunidadesConjuge.length > 0) {
      return;
    }

    const comunidadeDestino = comunidadesPessoa[0] ?? comunidadesConjuge[0];
    if (comunidadeDestino === undefined) {
      return;
    }

    const pessoaSemComunidade =
      comunidadesPessoa.length === 0 ? pessoaId : conjugeId;

    this.logger.log(
      `Adicionando pessoa ID ${pessoaSemComunidade} à comunidade ID ${comunidadeDestino}`,
    );
    await this.comunidadeService.adicionarPessoa(
      comunidadeDestino,
      pessoaSemComunidade,
    );
  }

  private async validateMarriageEligibility(
    pessoaExternal: Pessoa,
    conjugeExternal: Pessoa,
    pessoaId: number,
    conjugeId: number,
  ) {
    if (
      pessoaExternal.estadoCivil !== EstadoCivilEnum.CASADO.substring(0, 1) ||
      conjugeExternal.estadoCivil !== EstadoCivilEnum.CASADO.substring(0, 1)
    ) {
      throw new HttpException(
        'Apenas pessoas com estado civil casado podem se casar',
        400,
      );
    }

    if (pessoaExternal.sexo === conjugeExternal.sexo) {
      throw new HttpException(
        'Casal do mesmo sexo! Não existe casal do mesmo sexo. Verificar.',
        400,
      );
    }

    const existingConjuge = await this.pessoaCasalRepository.findFirst({
      OR: [
        {
          pessoaMaridoId: pessoaId,
        },
        {
          pessoaMaridoId: conjugeId,
        },
        {
          pessoaMulherId: pessoaId,
        },
        {
          pessoaMulherId: conjugeId,
        },
      ],
    });

    if (existingConjuge) {
      throw new HttpException(
        'Marido ou mulher já está em outro relacionamento.',
        400,
      );
    }
  }
}
