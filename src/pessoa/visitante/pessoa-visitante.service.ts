import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BaseService } from 'src/commons/base.service.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import {
  Prisma,
  tipoPessoaVisitante,
} from 'src/prisma/generated-client.js';
import { CreatePessoaVisitanteDto } from './dto/create-pessoa-visitante.dto.js';
import { UpdatePessoaVisitanteDto } from './dto/update-pessoa-visitante.dto.js';
import { PessoaVisitanteRepository } from '../repositories/pessoa-visitante.repository.js';
import type { PessoaVisitante } from 'neocatecumenal';
import { serializePessoaVisitanteResponse } from './pessoa-visitante.serializer.js';

type LocalizacaoVisitante = {
  dioceseId: number | null;
  paroquiaId: number | null;
};

@Injectable()
export class PessoaVisitanteService extends BaseService {
  constructor(
    private readonly pessoaVisitanteRepository: PessoaVisitanteRepository,
    abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(
    createPessoaVisitanteDto: CreatePessoaVisitanteDto,
    userId: string,
  ): Promise<PessoaVisitante> {
    this.validateCreateAbility('pessoaVisitante');

    const localizacao = this.resolverLocalizacao(
      createPessoaVisitanteDto.tipo,
      createPessoaVisitanteDto.dioceseId,
      createPessoaVisitanteDto.paroquiaId,
    );
    await this.validarLocalizacaoExiste(localizacao);

    const visitante = await this.pessoaVisitanteRepository.create({
      nome: this.normalizarTexto(createPessoaVisitanteDto.nome, 'nome'),
      descricao: this.normalizarTexto(
        createPessoaVisitanteDto.descricao,
        'descricao',
      ),
      tipo: createPessoaVisitanteDto.tipo,
      ...localizacao,
      cadastradoPorId: userId ?? null,
      atualizadoPorId: userId ?? null,
    });

    return serializePessoaVisitanteResponse(visitante);
  }

  async findOne(id: number): Promise<PessoaVisitante> {
    this.validateReadAbility('pessoaVisitante');

    const visitante = await this.pessoaVisitanteRepository.findAtivoPorIdOrThrow(
      id,
    );

    return serializePessoaVisitanteResponse(visitante);
  }

  async update(
    id: number,
    updatePessoaVisitanteDto: UpdatePessoaVisitanteDto,
    userId: string,
  ): Promise<PessoaVisitante> {
    this.validateUpdateAbility('pessoaVisitante');

    const atual =
      await this.pessoaVisitanteRepository.findAtivoPorIdOrThrow(id);

    const localizacao = this.resolverLocalizacao(
      updatePessoaVisitanteDto.tipo ?? atual.tipo,
      updatePessoaVisitanteDto.dioceseId !== undefined
        ? updatePessoaVisitanteDto.dioceseId
        : atual.dioceseId,
      updatePessoaVisitanteDto.paroquiaId !== undefined
        ? updatePessoaVisitanteDto.paroquiaId
        : atual.paroquiaId,
    );
    await this.validarLocalizacaoExiste(localizacao);

    const data: Prisma.pessoaVisitanteUncheckedUpdateInput = {
      atualizadoPorId: userId ?? null,
    };

    if (updatePessoaVisitanteDto.nome !== undefined) {
      data.nome = this.normalizarTexto(updatePessoaVisitanteDto.nome, 'nome');
    }
    if (updatePessoaVisitanteDto.descricao !== undefined) {
      data.descricao = this.normalizarTexto(
        updatePessoaVisitanteDto.descricao,
        'descricao',
      );
    }
    if (updatePessoaVisitanteDto.tipo !== undefined) {
      data.tipo = updatePessoaVisitanteDto.tipo;
    }
    if (updatePessoaVisitanteDto.dioceseId !== undefined) {
      data.dioceseId = localizacao.dioceseId;
    }
    if (updatePessoaVisitanteDto.paroquiaId !== undefined) {
      data.paroquiaId = localizacao.paroquiaId;
    }

    const visitante = await this.pessoaVisitanteRepository.updatePorId(
      id,
      data,
    );

    return serializePessoaVisitanteResponse(visitante);
  }

  async remove(id: number, userId: string): Promise<void> {
    this.validateDeleteAbility('pessoaVisitante');

    const visitante = await this.pessoaVisitanteRepository.findPorId(id);

    if (!visitante) {
      throw new NotFoundException(
        "O registro de 'Pessoa Visitante' não foi encontrado.",
      );
    }

    if (!visitante.ativo) {
      return;
    }

    await this.pessoaVisitanteRepository.updatePorId(id, {
      ativo: false,
      atualizadoPorId: userId ?? null,
    });
  }

  private resolverLocalizacao(
    tipo: tipoPessoaVisitante,
    dioceseId?: number | null,
    paroquiaId?: number | null,
  ): LocalizacaoVisitante {
    if (tipo === 'BISPO') {
      if (dioceseId == null) {
        throw new BadRequestException(
          "O campo 'dioceseId' é obrigatório para pessoa visitante do tipo BISPO.",
        );
      }
      if (paroquiaId != null) {
        throw new BadRequestException(
          "O campo 'paroquiaId' não é permitido para pessoa visitante do tipo BISPO.",
        );
      }

      return { dioceseId, paroquiaId: null };
    }

    if (tipo === 'PADRE') {
      if (paroquiaId == null) {
        throw new BadRequestException(
          "O campo 'paroquiaId' é obrigatório para pessoa visitante do tipo PADRE.",
        );
      }
      if (dioceseId != null) {
        throw new BadRequestException(
          "O campo 'dioceseId' não é permitido para pessoa visitante do tipo PADRE.",
        );
      }

      return { dioceseId: null, paroquiaId };
    }

    throw new BadRequestException(`Tipo de pessoa visitante inválido: ${tipo}`);
  }

  private async validarLocalizacaoExiste(
    localizacao: LocalizacaoVisitante,
  ): Promise<void> {
    if (localizacao.dioceseId != null) {
      await this.pessoaVisitanteRepository.findDioceseOrThrow(
        localizacao.dioceseId,
      );
    }

    if (localizacao.paroquiaId != null) {
      await this.pessoaVisitanteRepository.findParoquiaOrThrow(
        localizacao.paroquiaId,
      );
    }
  }

  private normalizarTexto(valor: string, campo: string): string {
    const normalizado = valor.trim();

    if (normalizado.length === 0) {
      throw new BadRequestException(`O campo '${campo}' não pode ser vazio.`);
    }

    return normalizado;
  }
}
