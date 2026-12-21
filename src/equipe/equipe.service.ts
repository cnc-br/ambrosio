import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { accessibleBy } from '@casl/prisma';
import { CreateEquipeDto } from './dto/create-equipe.dto.js';
import { UpdateEquipeDto } from './dto/update-equipe.dto.js';
import { FindAllEquipesQueryDto } from './dto/find-all-equipes-query.dto.js';
import { BaseService } from 'src/commons/base.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { TipoEquipeService } from 'src/configuracoes/tipo-equipe/tipo-equipe.service.js';
import { PessoaService } from 'src/pessoa/pessoa.service.js';
import { Pessoa } from 'neocatecumenal';
import { EquipeRepository } from './equipe.repository.js';
import type { FiltrosListagemEquipes } from './equipe.repository.js';
import {
  EquipeResponse,
  serializeEquipeResponse,
  serializeEquipeResponseList,
} from './equipe.serializer.js';
import {
  DescricaoEquipeExcedidaError,
  LIMITE_DESCRICAO_EQUIPE,
  montarDescricaoEquipe,
} from './equipe.descricao.js';

const MENSAGEM_EQUIPE_COM_COMUNIDADES =
  'Não é possível excluir a equipe: existem comunidades vinculadas.';

@Injectable()
export class EquipeService extends BaseService {
  constructor(
    private readonly equipeRepository: EquipeRepository,
    private readonly tipoEquipeService: TipoEquipeService,
    private readonly pessoaService: PessoaService,
    protected readonly abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(createEquipeDto: CreateEquipeDto, userId?: string) {
    this.validateCreateAbility('equipe');

    // Toda validação de escopo ocorre antes de qualquer escrita: nenhuma equipe
    // ou vínculo é gravado quando uma paróquia ou pessoa está fora do escopo.
    this.validarResponsavelPertenceAoPayload(
      createEquipeDto.responsavelId,
      createEquipeDto.pessoas,
    );
    await this.validarParoquiasNoEscopo(createEquipeDto.paroquias);
    await this.validarPessoasNoEscopo(createEquipeDto.pessoas);

    const tipoEquipe = await this.tipoEquipeService.findOne(
      createEquipeDto.tipoEquipeId,
    );
    const numeroEquipeNaComunidade =
      createEquipeDto.numeroEquipeNaComunidade ?? 1;
    const descricao = await this.montarDescricaoDoResponsavel(
      createEquipeDto.responsavelId,
      numeroEquipeNaComunidade,
    );

    const result = await this.equipeRepository.criarComVinculos(
      {
        descricao,
        numeroEquipeNaComunidade,
        responsavelId: createEquipeDto.responsavelId,
        tipoEquipeId: tipoEquipe.id,
        observacao: createEquipeDto.observacao,
        pessoas: createEquipeDto.pessoas,
        paroquias: createEquipeDto.paroquias,
      },
      userId,
    );

    return this.serializarEquipeComVinculos(result);
  }

  async findAll(query: FindAllEquipesQueryDto = {}): Promise<EquipeResponse[]> {
    this.validateReadAbility('equipe');

    const filtros: FiltrosListagemEquipes = {};

    if (query.paroquiaId) {
      filtros.paroquiaId = +query.paroquiaId;
    }

    if (query.tipoEquipeId) {
      filtros.tipoEquipeId = +query.tipoEquipeId;
    }

    const result = await this.equipeRepository.findManyParaListagem(filtros);
    return serializeEquipeResponseList(result);
  }

  async findOne(id: number): Promise<EquipeResponse> {
    this.validateReadAbility('equipe');
    const result = await this.equipeRepository.findDetalhadoPorId(id);
    if (!result) {
      throw new NotFoundException('Equipe não encontrada');
    }

    const pessoas: Pessoa[] = [];

    for (const pessoaEquipe of result.equipePessoas) {
      const pessoa = await this.pessoaService.findOne(pessoaEquipe.pessoaId);
      if (pessoa) {
        pessoas.push(pessoa);
      }
    }
    return serializeEquipeResponse(result, pessoas);
  }

  async update(id: number, updateEquipeDto: UpdateEquipeDto, userId?: string) {
    this.validateUpdateAbility('equipe');

    // A equipe existente precisa estar no escopo antes de qualquer alteração;
    // em seguida validam-se as novas paróquias e pessoas do payload (EQ-003/EQ-004).
    const equipeAtual = await this.validarEquipeNoEscopo(id);
    this.validarResponsavelPertenceAoPayload(
      updateEquipeDto.responsavelId,
      updateEquipeDto.pessoas,
    );
    await this.validarParoquiasNoEscopo(updateEquipeDto.paroquias);
    await this.validarPessoasNoEscopo(updateEquipeDto.pessoas);

    const numeroEquipeNaComunidade =
      updateEquipeDto.numeroEquipeNaComunidade ??
      equipeAtual.numeroEquipeNaComunidade;
    const descricao = await this.montarDescricaoDoResponsavel(
      updateEquipeDto.responsavelId,
      numeroEquipeNaComunidade,
    );

    const result = await this.equipeRepository.atualizarComVinculos(
      id,
      {
        descricao,
        numeroEquipeNaComunidade,
        responsavelId: updateEquipeDto.responsavelId,
        observacao: updateEquipeDto.observacao,
        tipoEquipeId: updateEquipeDto.tipoEquipeId,
        pessoas: updateEquipeDto.pessoas,
        paroquias: updateEquipeDto.paroquias,
      },
      userId,
    );

    return this.serializarEquipeComVinculos(result);
  }

  async remove(id: number) {
    this.validateDeleteAbility('equipe');

    if (!id || id <= 0) {
      throw new BadRequestException('ID inválido');
    }

    await this.validarEquipeNoEscopo(id);

    const comunidadesVinculadas =
      await this.equipeRepository.contarComunidadesVinculadas(id);

    if (comunidadesVinculadas > 0) {
      throw new ConflictException(MENSAGEM_EQUIPE_COM_COMUNIDADES);
    }

    try {
      // Remove os vínculos antes da equipe (mesmo padrão do CarismaService);
      // o `onDelete: Cascade` de equipePessoa/equipeParoquia também garante a
      // remoção.
      const result = await this.equipeRepository.removeComVinculos(id);

      this.logger.log(`Equipe ID ${id} removida com sucesso`);
      return result;
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2003') {
        throw new ConflictException(MENSAGEM_EQUIPE_COM_COMUNIDADES);
      }

      this.logger.error(`Erro ao remover equipe ${id}:`, (error as Error).message);
      throw error;
    }
  }

  /**
   * O responsável precisa fazer parte das pessoas da equipe (EQ-001); a
   * checagem acontece antes do escopo para responder 400 quando o vínculo
   * não existe, independentemente da região da pessoa.
   */
  private validarResponsavelPertenceAoPayload(
    responsavelId: number,
    pessoas: { id: number }[],
  ) {
    if (!pessoas.some((pessoa) => pessoa.id === responsavelId)) {
      throw new BadRequestException(
        'O responsável da equipe precisa estar entre as pessoas da equipe.',
      );
    }
  }

  /**
   * Monta a descrição automática a partir do vínculo ativo do responsável:
   * paróquia e comunidade do vínculo + número da equipe + nome da pessoa.
   * Sem vínculo ativo ou com descrição acima de 200 caracteres responde 400.
   */
  private async montarDescricaoDoResponsavel(
    responsavelId: number,
    numeroEquipeNaComunidade: number,
  ): Promise<string> {
    const [responsavel, comunidadeAtiva] = await Promise.all([
      this.pessoaService.findOne(responsavelId),
      this.equipeRepository.findComunidadeAtivaDaPessoa(responsavelId),
    ]);

    if (!comunidadeAtiva) {
      throw new BadRequestException(
        'O responsável da equipe precisa ter vínculo ativo com uma comunidade.',
      );
    }

    try {
      return montarDescricaoEquipe({
        paroquia: comunidadeAtiva.comunidade.paroquia.descricao,
        numeroDaComunidade:
          comunidadeAtiva.comunidade.numeroDaComunidade,
        numeroEquipeNaComunidade,
        nomeResponsavel: responsavel.nome,
      });
    } catch (error) {
      if (error instanceof DescricaoEquipeExcedidaError) {
        throw new BadRequestException(
          `A descrição da equipe não pode exceder ${LIMITE_DESCRICAO_EQUIPE} caracteres.`,
        );
      }
      throw error;
    }
  }

  /**
   * Garante que todas as pessoas do payload estão dentro do escopo de
   * atualização do usuário (paróquia para `SECRETARIA_PAROQUIA`, regiões para
   * `SECRETARIA_CNC`, irrestrito para `ADMIN`) antes de qualquer escrita.
   * Pessoa inexistente responde 404 e pessoa fora do escopo 403 (EQ-003).
   */
  private async validarPessoasNoEscopo(pessoas: { id: number }[]) {
    for (const pessoa of pessoas) {
      await this.pessoaService.validarPessoaDentroDoEscopoDeAtualizacao(
        pessoa.id,
      );
    }
  }

  /**
   * Garante que todas as paróquias do payload estão dentro do escopo regional
   * de leitura do usuário (regiões para `SECRETARIA_CNC`, irrestrito para
   * `ADMIN`). Paróquia inexistente responde 404 e fora do escopo 403 (EQ-004).
   */
  private async validarParoquiasNoEscopo(paroquias: number[]) {
    for (const paroquiaId of paroquias) {
      await this.validarParoquiaNoEscopo(
        paroquiaId,
        'Você não tem permissão para vincular paróquias fora das suas regiões.',
      );
    }
  }

  /**
   * Garante que a equipe existe e que todas as paróquias que ela atende já
   * estão nas regiões do usuário antes de editar/excluir (EQ-004). Equipes
   * legadas sem vínculos passam na verificação e são regularizadas na edição.
   */
  private async validarEquipeNoEscopo(id: number) {
    const equipe = await this.equipeRepository.findEquipeComParoquias(id);
    if (!equipe) {
      throw new NotFoundException('Equipe não encontrada');
    }

    for (const vinculo of equipe.equipeParoquias) {
      await this.validarParoquiaNoEscopo(
        vinculo.paroquiaId,
        'Você não tem permissão para gerenciar equipe fora das suas regiões.',
      );
    }

    return equipe;
  }

  private async validarParoquiaNoEscopo(
    paroquiaId: number,
    mensagemForaDoEscopo: string,
  ) {
    const escopo = accessibleBy(this.abilityService.ability, 'read').paroquia;

    const paroquiaNoEscopo = await this.equipeRepository.findParoquiaNoEscopo(
      paroquiaId,
      escopo,
    );
    if (paroquiaNoEscopo) {
      return;
    }

    // Distingue 404 (inexistente) de 403 (existente fora do escopo).
    const paroquia = await this.equipeRepository.findParoquiaPorId(paroquiaId);
    if (!paroquia) {
      throw new NotFoundException('Paróquia não encontrada');
    }

    throw new ForbiddenException(mensagemForaDoEscopo);
  }

  private serializarEquipeComVinculos(
    equipe: Awaited<ReturnType<EquipeRepository['criarComVinculos']>>,
  ): EquipeResponse {
    // O vínculo carrega o registro local de `pessoa` (mesmo formato usado na
    // listagem); o detalhe (`findOne`) enriquece com os dados do São Pedro.
    const pessoas = (equipe.equipePessoas?.map((vinculo) => vinculo.pessoa) ??
      []) as unknown as Pessoa[];
    return serializeEquipeResponse(equipe, pessoas);
  }
}
