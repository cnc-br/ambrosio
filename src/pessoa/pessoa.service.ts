import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { CreatePessoaDto } from './dto/create-pessoa.dto.js';
import { UpdatePessoaDto } from './dto/update-pessoa.dto.js';
import { SEXO_ENUM } from 'src/commons/enums/enums.js';
import { LIMIT_DEFAULT, PAGE_DEFAULT, UNIQUE_CONSTRAINT_FAILED } from 'src/commons/constants/constants.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { accessibleBy } from '@casl/prisma';
import { Pessoa, PessoaConjugue, PessoaContato } from 'neocatecumenal';
import { Prisma, situacaoReligiosa } from 'src/prisma/generated-client.js';
import { SituacaoReligiosaService } from 'src/configuracoes/situacao-religiosa/situacao-religiosa.service.js';
import { ComunidadeService } from 'src/comunidade/comunidade.service.js';
import { SaoPedroPessoaService } from 'src/external/sao-pedro/sao-pedro-pessoa.service.js';
import { SaoPedroContatoService } from 'src/external/sao-pedro/sao-pedro-contato.service.js';
import { BaseService } from 'src/commons/base.service.js';
import { serializePessoaResponse } from './pessoa.serializer.js';
import { isValidCPF } from 'src/commons/utils/is-valid-cpf.js';
import { PessoaRepository } from './repositories/pessoa.repository.js';
import { PessoaCasalRepository } from './repositories/pessoa-casal.repository.js';
import { PessoaVisitanteRepository } from './repositories/pessoa-visitante.repository.js';
import { BispoRepository } from './repositories/bispo.repository.js';
import { PresbiteroRepository } from './repositories/presbitero.repository.js';
import { serializeBispoResponse } from './bispo/bispo.serializer.js';
import { serializePresbiteroResponse } from './presbitero/presbitero.serializer.js';
import { serializePessoaVisitanteResponse } from './visitante/pessoa-visitante.serializer.js';
import { resolverTabelaClero } from './clero/situacao-religiosa-clero.js';

@Injectable()
export class PessoaService extends BaseService {
  constructor(
    private readonly pessoaRepository: PessoaRepository,
    private readonly pessoaCasalRepository: PessoaCasalRepository,
    private readonly pessoaVisitanteRepository: PessoaVisitanteRepository,
    private readonly bispoRepository: BispoRepository,
    private readonly presbiteroRepository: PresbiteroRepository,
    private situacaoReligiosaService: SituacaoReligiosaService,
    private readonly saoPedroPessoaService: SaoPedroPessoaService,
    private readonly saoPedroContatoService: SaoPedroContatoService,
    private readonly comunidadeService: ComunidadeService,
    abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(
    createPessoaDto: CreatePessoaDto,
    userId: string,
    comunidadeId?: number,
  ) {
    this.validateCreateAbility('pessoa');

    const situacaoReligiosa = await this.situacaoReligiosaService.findOne(
      createPessoaDto.situacaoReligiosa.id,
    );

    if (comunidadeId !== undefined) {
      await this.validarVinculoComunidade(comunidadeId);
    }

    const pessoa = await this.criarPessoaCompleta(
      createPessoaDto,
      situacaoReligiosa,
      userId,
    );

    if (comunidadeId !== undefined) {
      await this.vincularPessoaNaComunidade(comunidadeId, pessoa.id, userId);
    }

    return pessoa;
  }

  /**
   * Valida, antes de qualquer escrita, que a comunidade informada existe e está
   * dentro do escopo de atualização do usuário (404 inexistente, 403 fora do escopo).
   */
  private async validarVinculoComunidade(comunidadeId: number) {
    await this.comunidadeService.validarComunidadeDentroDoEscopoDeAtualizacao(
      comunidadeId,
    );
  }

  /**
   * Cria a pessoa na API externa (São Pedro) e na tabela local e serializa a
   * resposta. Responsabilidade isolada do fluxo de criação.
   *
   * A resolução da pessoa externa é idempotente por CPF: se um registro externo já
   * existe, ele é reutilizado em vez de duplicado (caso de retry após uma escrita
   * local ter falhado em tentativa anterior). A falha na escrita local é repropagada
   * para quem chamou, evitando que um registro externo órfão fique sem contraparte
   * local.
   */
  private async criarPessoaCompleta(
    createPessoaDto: CreatePessoaDto,
    situacaoReligiosa: situacaoReligiosa,
    userId: string,
  ) {
    const external = await this.obterOuCriarPessoaExterna(createPessoaDto);

    let pessoa: Awaited<ReturnType<PessoaRepository['create']>>;

    try {
      pessoa = await this.pessoaRepository.create({
        externalId: external.externalId,
        situacaoReligiosaId: situacaoReligiosa.id,
        cadastradoPorId: userId,
        atualizadoPorId: userId,
      });
    } catch (error) {
      this.logger.error(
        `Falha ao persistir pessoa localmente após criar/obter a pessoa externa ${external.externalId}`,
        error,
      );
      throw error;
    }

    try {
      await this.projetarClero(
        pessoa.id,
        external.nome,
        situacaoReligiosa,
        userId,
      );
    } catch (error) {
      this.logger.error(
        `Falha ao projetar clero para pessoa ${pessoa.id}. Desfazendo cadastro da pessoa.`,
        error,
      );
      await this.removerProjecaoClero(pessoa.id);
      await this.pessoaRepository.deletePorId(pessoa.id);
      throw error;
    }

    this.logger.log(
      `Pessoa ${external.nome} UUID: ${external.externalId} criada com ID ${pessoa.id}`,
    );
    return serializePessoaResponse(pessoa, external);
  }

  /**
   * Cria o registro de bispo ou presbítero correspondente à situação religiosa
   * da pessoa. Os campos eclesiásticos específicos ficam nulos: a localização é
   * derivada do vínculo da pessoa com a comunidade (bispo) ou preenchida depois
   * como paróquia de trabalho (presbítero).
   *
   * A projeção é idempotente por `pessoaId`: a consulta prévia cobre o caminho
   * normal e a unique da tabela cobre a corrida, tratada como sucesso.
   */
  private async projetarClero(
    pessoaId: number,
    nome: string,
    situacaoReligiosa: situacaoReligiosa,
    userId: string,
  ): Promise<void> {
    const tabela = resolverTabelaClero(situacaoReligiosa.descricao);

    if (tabela == null) {
      return;
    }

    if (tabela === 'bispo') {
      if (await this.bispoRepository.findByPessoaId(pessoaId)) {
        return;
      }

      try {
        await this.bispoRepository.create({
          nome,
          pessoaId,
          cadastradoPorId: userId ?? null,
          atualizadoPorId: userId ?? null,
        });
      } catch (error) {
        if (!this.isUniquePessoaIdError(error)) {
          throw error;
        }
      }

      return;
    }

    if (await this.presbiteroRepository.findByPessoaId(pessoaId)) {
      return;
    }

    try {
      await this.presbiteroRepository.create({
        nome,
        pessoaId,
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      });
    } catch (error) {
      if (!this.isUniquePessoaIdError(error)) {
        throw error;
      }
    }
  }

  /**
   * Remove uma eventual projeção de clero vinculada à pessoa. Usado nas
   * compensações para não deixar bispo/presbítero órfão após excluir a pessoa.
   */
  private async removerProjecaoClero(pessoaId: number): Promise<void> {
    await Promise.all([
      this.bispoRepository.deleteByPessoaId(pessoaId),
      this.presbiteroRepository.deleteByPessoaId(pessoaId),
    ]);
  }

  /**
   * `P2002` só é ignorado quando a violação é da unique `(pessoaId)`, que
   * representa a projeção já criada por uma requisição concorrente.
   */
  private isUniquePessoaIdError(error: unknown): boolean {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== UNIQUE_CONSTRAINT_FAILED
    ) {
      return false;
    }

    const target = error.meta?.target;

    if (Array.isArray(target)) {
      return target.includes('pessoaId');
    }

    return typeof target === 'string' && target.includes('pessoaId');
  }

  /**
   * Retorna a pessoa externa para o CPF informado, validando e reusando um
   * registro já existente ou criando um novo. Isso torna a criação externa
   * idempotente: um retry após uma falha de escrita local reutiliza o registro
   * externo anterior em vez de POSTar uma duplicata.
   *
   * - Sem CPF informado: sempre cria um novo registro externo.
   * - CPF inválido: lança `BadRequestException`.
   * - CPF já associado a uma pessoa local: lança `ConflictException`.
   * - CPF com registro externo, mas sem pessoa local (retry pós-falha): reutiliza
   *   o registro externo existente.
   */
  private async obterOuCriarPessoaExterna(
    createPessoaDto: CreatePessoaDto,
  ): Promise<Pessoa> {
    if (createPessoaDto.cpf) {
      if (!isValidCPF(createPessoaDto.cpf)) {
        throw new BadRequestException('CPF inválido');
      }

      const existente =
        await this.saoPedroPessoaService.getExternalPessoaByCpf(
          createPessoaDto.cpf,
        );

      if (existente) {
        const pessoaLocal = await this.pessoaRepository.findUniquePorExternalId(
          existente.externalId,
        );

        if (pessoaLocal) {
          this.logger.warn(
            `CPF ${createPessoaDto.cpf} já está cadastrado. Pertence a: ${existente.nome} (ID: ${pessoaLocal.id})`,
          );
          throw new ConflictException(
            `O CPF ja registrado para ${existente.nome} de id: ${pessoaLocal.id}`,
          );
        }

        this.logger.warn(
          `Pessoa externa já existente para CPF ${createPessoaDto.cpf}, reutilizando externalId ${existente.externalId}`,
        );
        return existente;
      }
    }

    return this.saoPedroPessoaService.createExternalPessoa(createPessoaDto);
  }

  /**
   * Vincula a pessoa recém-criada à comunidade. Se a criação do vínculo falhar
   * (caso residual, já que o escopo foi validado antes), desfaz o cadastro local
   * da pessoa e repropaga o erro para não deixar pessoa sem o vínculo solicitado.
   */
  private async vincularPessoaNaComunidade(
    comunidadeId: number,
    pessoaId: number,
    userId?: string,
  ) {
    try {
      await this.comunidadeService.adicionarPessoa(
        comunidadeId,
        pessoaId,
        userId,
      );
    } catch (error) {
      this.logger.error(
        `Falha ao vincular pessoa ${pessoaId} na comunidade ${comunidadeId}. Desfazendo cadastro da pessoa e a projeção de clero.`,
        error,
      );
      await this.removerProjecaoClero(pessoaId);
      await this.pessoaRepository.deletePorId(pessoaId);
      throw error;
    }
  }

  async findAll(page: number, limit: number) {
    this.validateReadAbility('pessoa');
    const { ability } = this.abilityService;
    const where = accessibleBy(ability, 'read').pessoa;

    if (!page) page = PAGE_DEFAULT;
    if (!limit) limit = LIMIT_DEFAULT;

    const skip = (page - 1) * limit;
    const take = skip + limit;

    const [externalPessoas, pessoas, bispos, presbiteros, visitantes] =
      await Promise.all([
        this.saoPedroPessoaService.findAllPessoas(),
        this.pessoaRepository.findManyParaListagem({
          where,
          skip: 0,
          take,
        }),
        this.bispoRepository.findManySemPessoa({ take }),
        this.presbiteroRepository.findManySemPessoa({ take }),
        this.pessoaVisitanteRepository.findManyAtivos({ take }),
      ]);

    this.logger.log(
      `Total de pessoas externas encontradas: ${externalPessoas.length}`,
    );

    // Monta um dicionário com externalId como chave
    const externalMap = new Map(
      externalPessoas.map((ep) => [ep.externalId, ep]),
    );

    const itens = [
      ...pessoas.map((pessoa) => ({
        origem: 'PESSOA' as const,
        id: pessoa.id,
        createdAt: pessoa.createdAt,
        serializar: () => {
          const externalPessoa = externalMap.get(pessoa.externalId);

          if (!externalPessoa) {
            this.logger.warn(
              `Pessoa com ID ${pessoa.id} não encontrada na API externa (externalId: ${pessoa.externalId})`,
            );
            return null;
          }

          return serializePessoaResponse(pessoa, externalPessoa, undefined);
        },
      })),
      ...bispos
        .filter((bispo) => bispo.pessoaId == null)
        .map((bispo) => ({
          origem: 'BISPO' as const,
          id: bispo.id,
          createdAt: bispo.createdAt,
          serializar: () => ({
            ...serializeBispoResponse(bispo),
            origem: 'BISPO' as const,
          }),
        })),
      ...presbiteros
        .filter((presbitero) => presbitero.pessoaId == null)
        .map((presbitero) => ({
          origem: 'PRESBITERO' as const,
          id: presbitero.id,
          createdAt: presbitero.createdAt,
          serializar: () => ({
            ...serializePresbiteroResponse(presbitero),
            origem: 'PRESBITERO' as const,
          }),
        })),
      ...visitantes.map((visitante) => ({
        origem: 'PESSOA_VISITANTE' as const,
        id: visitante.id,
        createdAt: visitante.createdAt,
        serializar: () => ({
          ...serializePessoaVisitanteResponse(visitante),
          origem: 'PESSOA_VISITANTE' as const,
        }),
      })),
    ];

    return itens
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() ||
          a.origem.localeCompare(b.origem) ||
          b.id - a.id,
      )
      .slice(skip, skip + limit)
      .map((item) => item.serializar())
      .filter(Boolean);
  }

  async findOneByCpf(cpf: string): Promise<Pessoa> {
    const externalPessoa =
      await this.saoPedroPessoaService.getExternalPessoaByCpf(cpf);

    if (!externalPessoa) {
      return null;
    }

    const pessoa = await this.pessoaRepository.findUniquePorExternalId(
      externalPessoa.externalId,
    );
    if (!pessoa) {
      return null;
    }

    const contatos = await this.fetchExternalContatos(pessoa.externalId);
    return serializePessoaResponse(pessoa, externalPessoa, undefined, contatos);
  }

  async findOne(id: number): Promise<Pessoa> {
    return this.findBy({ id });
  }

  async findByExternalId(externalId: string): Promise<Pessoa> {
    return this.findBy({ externalId });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async findBy(where: any): Promise<Pessoa> {
    const pessoa = await this.pessoaRepository.findDetalhadoOrThrow(where);

    const externalPessoa =
      await this.saoPedroPessoaService.findExternalPessoaByUuid(
        pessoa.externalId,
      );
    const conjugue = await this.getConjugue(
      pessoa.id,
      externalPessoa.sexo === 'M' ? SEXO_ENUM.MASCULINO : SEXO_ENUM.FEMININO,
    );
    const contatos = await this.fetchExternalContatos(pessoa.externalId);
    return serializePessoaResponse(pessoa, externalPessoa, conjugue, contatos);
  }

  async update(
    id: number,
    updatePessoaDto: UpdatePessoaDto,
    userId: string,
  ): Promise<Pessoa> {
    this.validateUpdateAbility('pessoa');

    await this.validarPessoaDentroDoEscopoDeAtualizacao(id);

    const pessoa = await this.findOne(id);
    if (updatePessoaDto.cpf && updatePessoaDto.cpf !== pessoa.cpf) {
      await this.analisarCPF(updatePessoaDto.cpf);
    }

    // TODO: implementar regra para alteração de estado civil e sexo caso a pessoa esteja casada, para evitar inconsistências no cadastro do casal

    if (updatePessoaDto.situacaoReligiosa) {
      const situacaoReligiosa = await this.situacaoReligiosaService.findOne(
        updatePessoaDto.situacaoReligiosa.id,
      );
      this.logger.log(
        `Atualizando situação religiosa da pessoa ID ${id} para ${situacaoReligiosa.descricao}`,
      );
      await this.pessoaRepository.updatePorId(id, {
        situacaoReligiosaId: situacaoReligiosa.id,
      });
    }

    await this.saoPedroPessoaService.updateExternalPessoa(
      pessoa.externalId,
      updatePessoaDto,
    );

    await this.pessoaRepository.updatePorId(id, {
      atualizadoPorId: userId,
    });

    return pessoa;
  }

  /**
   * Garante que a pessoa existe e está dentro do escopo de `update` do usuário
   * (paróquias vinculadas em `usuarioParoquia`), distinguindo 404 (inexistente)
   * de 403 (existente fora do escopo).
   *
   * É pública para permitir reuso nos fluxos de casal e contato, que validam
   * o escopo antes de qualquer escrita.
   */
  async validarPessoaDentroDoEscopoDeAtualizacao(id: number) {
    const updateScope = accessibleBy(
      this.abilityService.ability,
      'update',
    ).pessoa;

    const pessoaNoEscopo = await this.pessoaRepository.findNoEscopo(
      id,
      updateScope,
    );

    if (!pessoaNoEscopo) {
      await this.pessoaRepository.findUniqueOrThrowPorId(id);
      throw new ForbiddenException(
        'Você não tem permissão para atualizar pessoa fora das suas paróquias.',
      );
    }

    return pessoaNoEscopo;
  }

  private async fetchExternalContatos(
    pessoaUuid: string,
  ): Promise<PessoaContato[]> {
    try {
      return await this.saoPedroContatoService.findExternalContatos(pessoaUuid);
    } catch {
      this.logger.warn(
        `Não foi possível buscar os contatos da pessoa externalId: ${pessoaUuid}`,
      );
      return [];
    }
  }

  private async getConjugue(
    pessoaId: number,
    sexoPessoa: SEXO_ENUM,
  ): Promise<PessoaConjugue> {
    const where =
      sexoPessoa === SEXO_ENUM.MASCULINO
        ? { pessoaMaridoId: pessoaId }
        : { pessoaMulherId: pessoaId };

    const casal = await this.pessoaCasalRepository.findFirst(where);

    if (!casal) {
      this.logger.warn(
        `Pessoa com ID ${pessoaId} está com estado civil casado, mas não possui conjugue cadastrado.`,
      );
      return null;
    }

    const conjugue = await this.pessoaRepository.findBasicoPorIdOrThrow(
      sexoPessoa === SEXO_ENUM.MASCULINO
        ? casal.pessoaMulherId
        : casal.pessoaMaridoId,
    );
    const externalConjugue =
      await this.saoPedroPessoaService.findExternalPessoaByUuid(
        conjugue.externalId,
      );
    return {
      id: conjugue.id,
      nome: externalConjugue.nome,
      externalId: externalConjugue.externalId,
    };
  }

  async analisarCPF(cpf?: string | null) {
    if (cpf === undefined || cpf === null || cpf === '') {
      this.logger.log('CPF não informado');
      return;
    }

    if (!isValidCPF(cpf)) {
      throw new BadRequestException('CPF inválido');
    }

    const pessoa = await this.findOneByCpf(cpf);
    this.logger.debug(`Resultado da busca por CPF ${cpf}: ${pessoa ? 'Encontrado' : 'Não encontrado'}`);
    if (pessoa) {
      this.logger.warn(
        `CPF ${cpf} já está cadastrado. Pertence a: ${pessoa.nome} (ID: ${pessoa.id})`,
      );
      throw new ConflictException(
        `O CPF ja registrado para ${pessoa.nome} de id: ${pessoa.id}`,
      );
    }
  }
}
