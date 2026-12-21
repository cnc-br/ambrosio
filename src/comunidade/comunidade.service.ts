import { ForbiddenException, Injectable } from '@nestjs/common';
import { accessibleBy } from '@casl/prisma';
import { UpdateComunidadeDto } from './dto/update-comunidade.dto.js';
import { BaseService } from 'src/commons/base.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { Prisma } from 'src/prisma/generated-client.js';
import { HistoricoService } from './historico/historico.service.js';
import {
  ENDERECO_INCLUDE,
  PESSOA_CARISMA_INCLUDE,
} from 'src/prisma/includes.js';
import serializeComunidadeResponse, {
  ComunidadeResponse,
  MapaPessoasExternas,
} from './comunidade.serialize.js';
import { CreateComunidadeDto } from './dto/create-comunidade.dto.js';
import { MotivoMovimentacao } from './dto/mover-pessoa.dto.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { EQUIPE_DETALHE_INCLUDE } from 'src/equipe/equipe.repository.js';

@Injectable()
export class ComunidadeService extends BaseService {
  constructor(
    private prisma: PrismaService,
    private readonly historicoService: HistoricoService,
    protected readonly abilityService: CaslAbilityService,
    private readonly saoPedroPessoaService: SaoPedroPessoaService,
  ) {
    super(abilityService);
  }

  async create(createComunidadeDto: CreateComunidadeDto, userId?: string) {
    this.validateCreateAbility('comunidade');

    // Projeção única do escopo de paróquia do perfil (paróquias do usuário ou
    // paróquias dos setores vinculados), consumida também pelos demais serviços.
    const paroquiaScope = accessibleBy(
      this.abilityService.ability,
      'read',
    ).paroquia;

    const paroquia = await this.prisma.paroquia.findFirst({
      where: {
        AND: [{ id: createComunidadeDto.paroquiaId }, paroquiaScope],
      },
    });

    if (!paroquia) {
      // Distingue 404 (paróquia inexistente) de 403 (paróquia fora do escopo)
      await this.prisma.paroquia.findUniqueOrThrow({
        where: { id: createComunidadeDto.paroquiaId },
      });
      throw new ForbiddenException(
        'Você não tem permissão para cadastrar comunidade fora das suas paróquias.',
      );
    }

    if (createComunidadeDto.equipeId != null) {
      await this.validarEquipeExiste(createComunidadeDto.equipeId);
    }

    const comunidade = await this.prisma.comunidade.create({
      data: {
        numeroDaComunidade: createComunidadeDto.numeroDaComunidade,
        quantidadeMembros: createComunidadeDto.quantidadeMembros,
        paroquiaId: paroquia.id,
        equipeId: createComunidadeDto.equipeId ?? null,
        observacao: createComunidadeDto.observacao,
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      },
    });

    try {
      await this.historicoService.create({
        comunidadeId: comunidade.id,
        numeroComunidade: comunidade.numeroDaComunidade,
        descricao: `Comunidade ${comunidade.numeroDaComunidade} cadastrada no sistema.`,
      }, userId);
    } catch (error) {
      await this.remove(comunidade.id);
      this.logger.error(
        `Erro ao criar historico para comunidade ${comunidade.numeroDaComunidade} - (ID: ${comunidade.id}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return await this.findOne(comunidade.id);
  }

  async findAll(paroquiaId?: number, numeroDaComunidade?: number) {
    this.validateReadAbility('comunidade');
    const where: Prisma.comunidadeWhereInput = {
      AND: [
        accessibleBy(this.abilityService.ability, 'read').comunidade,
        {
          ...(paroquiaId != null && { paroquiaId }),
          ...(numeroDaComunidade != null && { numeroDaComunidade }),
        },
      ],
    };

    const comunidades = await this.prisma.comunidade.findMany({
      where,
      include: {
        paroquia: {
          include: {
            endereco: ENDERECO_INCLUDE,
            diocese: {
              include: {
                tipoDiocese: true,
                endereco: ENDERECO_INCLUDE,
              },
            },
          },
        },
        etapa: true,
        equipe: { include: EQUIPE_DETALHE_INCLUDE },
        comunidadeEtapas: {
          include: {
            etapa: true,
          },
        },
      },
      orderBy: { numeroDaComunidade: 'asc' },
    });
    return comunidades.map((comunidade) =>
      serializeComunidadeResponse(comunidade),
    );
  }

  /**
   * Comunidades em que a pessoa possui vínculo ativo (sem data de saída).
   */
  async findComunidadesAtivasPorPessoaId(pessoaId: number): Promise<number[]> {
    this.validateReadAbility('comunidade');
    const vinculos = await this.prisma.comunidadePessoa.findMany({
      where: { pessoaId, dataSaida: null },
      select: { comunidadeId: true },
    });
    return vinculos.map((vinculo) => vinculo.comunidadeId);
  }

  async findOne(id: number): Promise<ComunidadeResponse> {
    this.validateReadAbility('comunidade');
    const comunidade = await this.prisma.comunidade.findFirstOrThrow({
      where: { id },
      include: {
        etapa: true,
        equipe: { include: EQUIPE_DETALHE_INCLUDE },
        comunidadeEtapas: {
          include: {
            etapa: true,
            equipe: true,
          },
        },
        paroquia: {
          include: {
            diocese: {
              include: {
                tipoDiocese: true,
                endereco: ENDERECO_INCLUDE,
              },
            },
          },
        },
        comunidadePessoas: {
          include: {
            pessoa: {
              include: {
                pessoaCarismas: PESSOA_CARISMA_INCLUDE,
                casamentosComoMarido: {
                  include: {
                    mulher: {
                      select: { id: true, externalId: true },
                    },
                  },
                },
                casamentosComoMulher: {
                  include: {
                    marido: {
                      select: { id: true, externalId: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const mapaPessoas = await this.resolverNomesCarismas(comunidade);
    return serializeComunidadeResponse(comunidade, mapaPessoas);
  }

  /**
   * Coleta os `externalId` das pessoas vinculadas à comunidade (e dos
   * cônjuges via `pessoaCasal`) e resolve o `nome` na API externa São Pedro,
   * montando um mapa `externalId → { id, externalId, nome }`.
   */
  private async resolverNomesCarismas(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    comunidade: any,
  ): Promise<MapaPessoasExternas> {
    const externalIds = new Set<string>();
    const pessoas = comunidade?.comunidadePessoas?.map(
      (v) => v?.pessoa,
    ) || [];

    for (const pessoa of pessoas) {
      if (!pessoa) continue;
      if (pessoa.externalId) externalIds.add(pessoa.externalId);

      const conjugeComoMarido = pessoa.casamentosComoMarido?.[0]?.mulher;
      const conjugeComoMulher = pessoa.casamentosComoMulher?.[0]?.marido;
      const conjuge = conjugeComoMarido ?? conjugeComoMulher;
      if (conjuge?.externalId) externalIds.add(conjuge.externalId);
    }

    const mapa: MapaPessoasExternas = new Map();
    await Promise.all(
      Array.from(externalIds).map(async (uuid) => {
        try {
          const pessoa = await this.saoPedroPessoaService.findExternalPessoaByUuid(
            uuid,
          );
          if (pessoa?.externalId) {
            mapa.set(pessoa.externalId, {
              id: pessoa.id,
              externalId: pessoa.externalId,
              nome: pessoa.nome,
            });
          }
        } catch (error) {
          this.logger.warn(
            `Não foi possível resolver nome externo da pessoa ${uuid} para carismas: ${error instanceof Error ? error.message : String(error)}
            }`,
          );
        }
      }),
    );

    return mapa;
  }

  async update(
    id: number,
    updateComunidadeDto: UpdateComunidadeDto,
    userId?: string,
  ) {
    this.validateUpdateAbility('comunidade');

    await this.validarComunidadeDentroDoEscopoDeAtualizacao(id);

    if (
      updateComunidadeDto.equipeId !== undefined &&
      updateComunidadeDto.equipeId !== null
    ) {
      await this.validarEquipeExiste(updateComunidadeDto.equipeId);
    }

    await this.historicoService.create({
      comunidadeId: id,
      numeroComunidade: updateComunidadeDto.numeroDaComunidade,
      descricao: `Comunidade com ${updateComunidadeDto.quantidadeMembros} membros.`,
    }, userId);

    await this.prisma.comunidade.update({
      where: { id },
      data: {
        numeroDaComunidade: updateComunidadeDto.numeroDaComunidade,
        quantidadeMembros: updateComunidadeDto.quantidadeMembros,
        observacao: updateComunidadeDto.observacao,
        etapaAtualId: updateComunidadeDto.etapaAtualId,
        ...(updateComunidadeDto.equipeId !== undefined
          ? { equipeId: updateComunidadeDto.equipeId }
          : {}),
        ...(userId ? { atualizadoPorId: userId } : {}),
      },
    });

    return this.findOne(id);
  }

  /**
   * Valida que a equipe informada como equipe que leva a comunidade existe.
   * A ausência responde 404 antes de qualquer escrita (CO-003).
   */
  private async validarEquipeExiste(equipeId: number) {
    await this.prisma.equipe.findUniqueOrThrow({
      where: { id: equipeId },
    });
  }

  remove(id: number) {
    this.validateDeleteAbility('comunidade');
    this.logger.log(`Removendo comunidade de id ${id}`);
    return this.prisma.comunidade.delete({
      where: { id },
    });
  }

  async adicionarPessoa(
    comunidadeId: number,
    pessoaId: number,
    userId?: string,
  ) {
    this.validateUpdateAbility('comunidade');
    await this.validarComunidadeDentroDoEscopoDeAtualizacao(comunidadeId);
    await this.validarPessoaDentroDoEscopoDeAtualizacao(pessoaId);
    // O vínculo é único por (comunidade, pessoa). Se já existir um vínculo
    // encerrado, reativa-o em vez de inserir uma linha duplicada. A data de
    // entrada original é preservada.
    return this.prisma.comunidadePessoa.upsert({
      where: {
        comunidadeId_pessoaId: { comunidadeId, pessoaId },
      },
      create: {
        dataEntrada: new Date(),
        comunidadeId,
        pessoaId,
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      },
      update: {
        dataSaida: null,
        ...(userId ? { atualizadoPorId: userId } : {}),
      },
    });
  }

  async removerPessoa(comunidadeId: number, pessoaId: number) {
    this.validateUpdateAbility('comunidade');
    await this.validarComunidadeDentroDoEscopoDeAtualizacao(comunidadeId);
    return this.prisma.comunidadePessoa.delete({
      where: {
        comunidadeId_pessoaId: {
          comunidadeId,
          pessoaId,
        },
      },
    });
  }

  /**
   * Move a pessoa (e o cônjuge vinculado, quando houver) para a comunidade de
   * destino em uma única operação. O `motivo` define o que acontece com o
   * vínculo de origem: `TRANSFERENCIA` o encerra com `dataSaida` (preserva o
   * histórico) e `CORRECAO_CADASTRO` o remove (cadastro feito na comunidade
   * errada). Ver CO-002/PE-003.
   */
  async moverPessoa(
    idDestino: number,
    pessoaId: number,
    motivo: MotivoMovimentacao = MotivoMovimentacao.TRANSFERENCIA,
    userId?: string,
  ) {
    this.validateUpdateAbility('comunidade');

    await this.validarComunidadeDentroDoEscopoDeAtualizacao(idDestino);
    await this.validarPessoaDentroDoEscopoDeAtualizacao(pessoaId);

    const pessoasAMover = [pessoaId];

    const conjugeId = await this.resolverConjugeId(pessoaId);
    if (conjugeId !== undefined) {
      const conjugeVinculado = await this.prisma.comunidadePessoa.findFirst({
        where: { pessoaId: conjugeId, dataSaida: null },
        select: { id: true },
      });

      if (conjugeVinculado) {
        await this.validarPessoaDentroDoEscopoDeAtualizacao(conjugeId);
        pessoasAMover.push(conjugeId);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const id of pessoasAMover) {
        await this.moverVinculo(tx, idDestino, id, motivo, userId);
      }
    });

    return this.findOne(idDestino);
  }

  /**
   * Trata os vínculos ativos da pessoa fora do destino conforme o `motivo` e
   * cria/reativa o vínculo na comunidade de destino. Executado dentro da
   * transação da movimentação.
   */
  private async moverVinculo(
    tx: Prisma.TransactionClient,
    idDestino: number,
    pessoaId: number,
    motivo: MotivoMovimentacao,
    userId?: string,
  ) {
    const vinculoDeOrigem = {
      pessoaId,
      dataSaida: null,
      comunidadeId: { not: idDestino },
    };

    if (motivo === MotivoMovimentacao.CORRECAO_CADASTRO) {
      await tx.comunidadePessoa.deleteMany({ where: vinculoDeOrigem });
    } else {
      await tx.comunidadePessoa.updateMany({
        where: vinculoDeOrigem,
        data: {
          dataSaida: new Date(),
          ...(userId ? { atualizadoPorId: userId } : {}),
        },
      });
    }

    await tx.comunidadePessoa.upsert({
      where: {
        comunidadeId_pessoaId: { comunidadeId: idDestino, pessoaId },
      },
      create: {
        comunidadeId: idDestino,
        pessoaId,
        dataEntrada: new Date(),
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      },
      update: {
        dataSaida: null,
        ...(userId ? { atualizadoPorId: userId } : {}),
      },
    });
  }

  /**
   * Resolve o id do cônjuge da pessoa em `pessoaCasal`, independentemente de
   * ela ser o marido ou a mulher.
   */
  private async resolverConjugeId(
    pessoaId: number,
  ): Promise<number | undefined> {
    const casal = await this.prisma.pessoaCasal.findFirst({
      where: {
        OR: [{ pessoaMaridoId: pessoaId }, { pessoaMulherId: pessoaId }],
      },
      select: { pessoaMaridoId: true, pessoaMulherId: true },
    });

    if (!casal) {
      return undefined;
    }

    return casal.pessoaMaridoId === pessoaId
      ? casal.pessoaMulherId
      : casal.pessoaMaridoId;
  }

  /**
   * Garante que a comunidade existe e está dentro do escopo de `update` do usuário
   * (paróquias vinculadas em `usuarioParoquia`), distinguindo 404 (inexistente)
   * de 403 (existente fora do escopo).
   *
   * É pública para permitir reuso no fluxo de cadastro de pessoa vinculada a uma
   * comunidade (validação antes de qualquer escrita).
   */
  async validarComunidadeDentroDoEscopoDeAtualizacao(id: number) {
    const updateScope = accessibleBy(
      this.abilityService.ability,
      'update',
    ).comunidade;

    const comunidadeNoEscopo = await this.prisma.comunidade.findFirst({
      where: { AND: [{ id }, updateScope] },
    });

    if (!comunidadeNoEscopo) {
      await this.prisma.comunidade.findUniqueOrThrow({ where: { id } });
      throw new ForbiddenException(
        'Você não tem permissão para atualizar comunidade fora das suas paróquias.',
      );
    }

    return comunidadeNoEscopo;
  }

  /**
   * Garante que a pessoa existe e está dentro do escopo de `update` do usuário
   * (paróquias vinculadas em `usuarioParoquia`), distinguindo 404 (inexistente)
   * de 403 (existente fora do escopo). Evita que o vínculo criado por
   * `adicionarPessoa` conceda autorização de edição sobre uma pessoa que já
   * estava fora do escopo.
   */
  private async validarPessoaDentroDoEscopoDeAtualizacao(pessoaId: number) {
    const updateScope = accessibleBy(
      this.abilityService.ability,
      'update',
    ).pessoa;

    const pessoaNoEscopo = await this.prisma.pessoa.findFirst({
      where: { AND: [{ id: pessoaId }, updateScope] },
    });

    if (!pessoaNoEscopo) {
      await this.prisma.pessoa.findUniqueOrThrow({ where: { id: pessoaId } });
      throw new ForbiddenException(
        'Você não tem permissão para atualizar pessoa fora das suas paróquias.',
      );
    }

    return pessoaNoEscopo;
  }

}
