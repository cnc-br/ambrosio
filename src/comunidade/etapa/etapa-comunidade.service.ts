import { Injectable } from '@nestjs/common';
import { CreateEtapaDto } from './dto/create-etapa.dto.js';
import { UpdateEtapaDto } from './dto/update-etapa.dto.js';
import { BaseService } from 'src/commons/base.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { ComunidadeService } from '../comunidade.service.js';
import { ComunidadeEtapa, ParteEtapaEnum } from 'neocatecumenal';
import type { Prisma } from 'src/prisma/generated-client.js';

type ComunidadeEtapaComEtapa = Prisma.comunidadeEtapaGetPayload<{
  include: { etapa: true };
}>;

function serializeComunidadeEtapa(
  registro: ComunidadeEtapaComEtapa,
): ComunidadeEtapa {
  return {
    ...registro,
    etapa: {
      id: registro.etapa.id,
      descricao: registro.etapa.descricao,
      parteEtapa: registro.etapa.parteEtapa as ParteEtapaEnum,
    },
  };
}

@Injectable()
export class EtapaComunidadeService extends BaseService {
  constructor(
    private prisma: PrismaService,
    private readonly comunidadeService: ComunidadeService,
    protected readonly abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(
    comunidadeId: number,
    createEtapaDto: CreateEtapaDto,
    userId?: string,
  ) {
    this.validateCreateAbility('etapa');
    this.logger.log(`Creating etapa for comunidade ${comunidadeId}`);

    // `equipeId` aqui é o histórico da equipe que conduziu a etapa; a equipe
    // atual da comunidade vive em `comunidade.equipeId` e não é alterada por
    // operações de etapa (CO-003).
    const etapa = await this.prisma.comunidadeEtapa.create({
      data: {
        comunidadeId,
        etapaId: createEtapaDto.etapaId,
        equipeId: createEtapaDto.equipeId,
        dataInicio: createEtapaDto.dataInicio,
        observacao: createEtapaDto.observacao,
        localConvivencia: createEtapaDto.localConvivencia,
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      },
    });

    // Atualiza a etapaAtualId da comunidade para a etapa recém-criada
    await this.comunidadeService.update(
      etapa.comunidadeId,
      {
        etapaAtualId: etapa.etapaId,
      },
      userId,
    );

    return etapa;
  }

  async findAll(comunidadeId: number): Promise<ComunidadeEtapa[]> {
    this.validateReadAbility('etapa');
    // TODO: futuramente vai precisar de listar a equipe. Nesse caso precisa criar um arquivo serializador
    const registros = await this.prisma.comunidadeEtapa.findMany({
      where: { comunidadeId },
      include: {
        etapa: true,
      },
      orderBy: { etapaId: 'asc' },
    });

    return registros.map(serializeComunidadeEtapa);
  }

  async findOne(comunidadeId: number, id: number): Promise<ComunidadeEtapa> {
    this.validateReadAbility('etapa');
    const registro = await this.prisma.comunidadeEtapa.findFirstOrThrow({
      where: { id, comunidadeId },
      include: {
        etapa: true,
      },
    });

    return serializeComunidadeEtapa(registro);
  }

  async update(id: number, dto: UpdateEtapaDto, userId?: string) {
    this.validateUpdateAbility('etapa');

    // `equipeId` em comunidadeEtapa é apenas histórico da equipe que conduziu a
    // etapa; editar a etapa não altera a equipe atual da comunidade.
    return this.prisma.comunidadeEtapa.update({
      where: { id },
      data: {
        etapaId: dto.etapaId,
        equipeId: dto.equipeId,
        localConvivencia: dto.localConvivencia,
        dataInicio: dto.dataInicio,
        observacao: dto.observacao,
        ...(userId ? { atualizadoPorId: userId } : {}),
      },
    });
  }

  async remove(comunidadeId: number, id: number) {
    this.validateDeleteAbility('etapa');

    await this.prisma.comunidadeEtapa.findFirstOrThrow({
      where: { id, comunidadeId },
      select: { id: true },
    });

    this.logger.log(`Removendo etapa ${id} da comunidade ${comunidadeId}`);

    return this.prisma.comunidadeEtapa.delete({
      where: { id },
    });
  }
}
