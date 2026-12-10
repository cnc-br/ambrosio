import { Injectable, BadRequestException } from '@nestjs/common';
import { CreateEquipeDto } from './dto/create-equipe.dto.js';
import { UpdateEquipeDto } from './dto/update-equipe.dto.js';
import { BaseService } from 'src/commons/base.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { TipoEquipeService } from 'src/configuracoes/tipo-equipe/tipo-equipe.service.js';
import { PessoaService } from 'src/pessoa/pessoa.service.js';
import { Equipe, Pessoa } from 'neocatecumenal';
import {
  serializeEquipeResponse,
  serializeEquipeResponseList,
} from './equipe.serializer.js';

@Injectable()
export class EquipeService extends BaseService {
  constructor(
    private prisma: PrismaService,
    private readonly tipoEquipeService: TipoEquipeService,
    private readonly pessoaService: PessoaService,
    protected readonly abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(createEquipeDto: CreateEquipeDto, userId?: string) {
    this.validateCreateAbility('equipe');

    // Valida o escopo de todas as pessoas antes de criar a equipe ou gravar
    // qualquer vínculo, evitando equipes com pessoas fora das paróquias/regiões
    // do usuário (EQ-003).
    await this.validarPessoasNoEscopo(createEquipeDto.pessoas);

    const tipoEquipe = await this.tipoEquipeService.findOne(
      createEquipeDto.tipoEquipeId,
    );

    const result = await this.prisma.equipe.create({
      data: {
        descricao: createEquipeDto.descricao,
        tipoEquipeId: tipoEquipe.id,
        observacao: createEquipeDto.observacao,
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      },
    });

    await this.syncEquipePessoas(
      result.id,
      result.descricao,
      createEquipeDto.pessoas,
      userId,
    );

    return this.prisma.equipe.findUnique({
      where: { id: result.id },
      include: {
        tipoEquipe: true,
        equipePessoas: { include: { pessoa: true } },
      },
    });
  }

  async findAll(): Promise<Equipe[]> {
    this.validateReadAbility('equipe');
    const result = await this.prisma.equipe.findMany({
      select: {
        id: true,
        descricao: true,
        tipoEquipe: true,
        observacao: true,
        createdAt: true,
      },
    });
    return serializeEquipeResponseList(result);
  }

  async findOne(id: number): Promise<Equipe> {
    this.validateReadAbility('equipe');
    const result = await this.prisma.equipe.findFirstOrThrow({
      where: { id },
      include: {
        tipoEquipe: true,
        equipePessoas: { include: { pessoa: true } },
      },
    });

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

    // Valida o escopo de todas as pessoas antes de atualizar a equipe ou gravar
    // qualquer vínculo (EQ-003).
    await this.validarPessoasNoEscopo(updateEquipeDto.pessoas);

    await this.prisma.equipe.update({
      where: { id },
      data: {
        descricao: updateEquipeDto.descricao,
        observacao: updateEquipeDto.observacao,
        tipoEquipeId: updateEquipeDto.tipoEquipeId,
        ...(userId ? { atualizadoPorId: userId } : {}),
      },
    });

    await this.syncEquipePessoas(
      id,
      updateEquipeDto.descricao,
      updateEquipeDto.pessoas,
      userId,
    );

    return this.prisma.equipe.findUnique({
      where: { id },
      include: {
        tipoEquipe: true,
        equipePessoas: { include: { pessoa: true } },
      },
    });
  }

  async remove(id: number) {
    this.validateDeleteAbility('equipe');

    if (!id || id <= 0) {
      throw new BadRequestException('ID inválido');
    }

    try {
      // Remove os vínculos antes da equipe (mesmo padrão do CarismaService);
      // o `onDelete: Cascade` de equipePessoa também garante a remoção.
      await this.prisma.equipePessoa.deleteMany({ where: { equipeId: id } });
      const result = await this.prisma.equipe.delete({ where: { id } });

      this.logger.log(`Equipe ID ${id} removida com sucesso`);
      return result;
    } catch (error) {
      this.logger.error(`Erro ao remover equipe ${id}:`, (error as Error).message);
      throw error;
    }
  }

  /**
   * Garante que todas as pessoas do payload estão dentro do escopo de
   * atualização do usuário (paróquia para `SECRETARIA_PAROQUIA`, regiões para
   * `SECRETARIA_CNC`, irrestrito para `ADMIN`) antes de qualquer escrita.
   * Pessoa inexistente responde 404 e pessoa fora do escopo 403.
   */
  private async validarPessoasNoEscopo(pessoas: { id: number }[]) {
    for (const pessoa of pessoas) {
      await this.pessoaService.validarPessoaDentroDoEscopoDeAtualizacao(
        pessoa.id,
      );
    }
  }

  private async syncEquipePessoas(
    equipeId: number,
    descricaoEquipe: string,
    pessoas: { id: number }[],
    userId?: string,
  ) {
    for (const pessoa of pessoas) {
      await this.pessoaService.findOne(pessoa.id);
      await this.prisma.equipePessoa.upsert({
        where: {
          equipeId_pessoaId: {
            equipeId,
            pessoaId: pessoa.id,
          },
        },
        update: {
          observacao: `Equipe/Pessoa de: ${descricaoEquipe}`,
          ...(userId ? { atualizadoPorId: userId } : {}),
        },
        create: {
          equipeId,
          pessoaId: pessoa.id,
          observacao: `Equipe/Pessoa de: ${descricaoEquipe}`,
          cadastradoPorId: userId ?? null,
          atualizadoPorId: userId ?? null,
        },
      });
    }
  }
}
