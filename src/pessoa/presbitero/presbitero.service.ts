import { Injectable } from '@nestjs/common';
import type { Presbitero } from 'neocatecumenal';
import { Prisma } from 'src/prisma/generated-client.js';
import { BaseService } from 'src/commons/base.service.js';
import { normalizarData } from 'src/commons/utils/normalizar-data.js';
import {
  normalizarOpcional,
  normalizarTexto,
} from 'src/commons/utils/normalizar-texto.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { CreatePresbiteroDto } from './dto/create-presbitero.dto.js';
import { UpdatePresbiteroDto } from './dto/update-presbitero.dto.js';
import { PresbiteroRepository } from '../repositories/presbitero.repository.js';
import { serializePresbiteroResponse } from './presbitero.serializer.js';

@Injectable()
export class PresbiteroService extends BaseService {
  constructor(
    private readonly presbiteroRepository: PresbiteroRepository,
    abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(
    createPresbiteroDto: CreatePresbiteroDto,
    userId: string,
  ): Promise<Presbitero> {
    this.validateCreateAbility('presbitero');

    if (createPresbiteroDto.paroquiaId != null) {
      await this.presbiteroRepository.findParoquiaOrThrow(
        createPresbiteroDto.paroquiaId,
      );
    }

    const presbitero = await this.presbiteroRepository.create({
      nome: normalizarTexto(createPresbiteroDto.nome, 'nome'),
      nomeConhecido: normalizarOpcional(
        createPresbiteroDto.nomeConhecido,
      ),
      funcaoParoquial: createPresbiteroDto.funcaoParoquial ?? null,
      dataNascimento: normalizarData(
        createPresbiteroDto.dataNascimento,
      ),
      numeroTelefone: normalizarOpcional(
        createPresbiteroDto.numeroTelefone,
      ),
      tipoTelefone: createPresbiteroDto.tipoTelefone ?? null,
      email: normalizarOpcional(createPresbiteroDto.email),
      observacao: normalizarOpcional(createPresbiteroDto.observacao),
      paroquiaId: createPresbiteroDto.paroquiaId ?? null,
      cadastradoPorId: userId ?? null,
      atualizadoPorId: userId ?? null,
    });

    return serializePresbiteroResponse(presbitero);
  }

  async findOne(id: number): Promise<Presbitero> {
    this.validateReadAbility('presbitero');

    const presbitero = await this.presbiteroRepository.findByIdOrThrow(id);

    return serializePresbiteroResponse(presbitero);
  }

  async update(
    id: number,
    updatePresbiteroDto: UpdatePresbiteroDto,
    userId: string,
  ): Promise<Presbitero> {
    this.validateUpdateAbility('presbitero');

    await this.presbiteroRepository.findByIdOrThrow(id);

    if (
      updatePresbiteroDto.paroquiaId !== undefined &&
      updatePresbiteroDto.paroquiaId !== null
    ) {
      await this.presbiteroRepository.findParoquiaOrThrow(
        updatePresbiteroDto.paroquiaId,
      );
    }

    const data: Prisma.presbiteroUncheckedUpdateInput = {
      atualizadoPorId: userId ?? null,
    };

    if (updatePresbiteroDto.nome !== undefined) {
      data.nome = normalizarTexto(updatePresbiteroDto.nome, 'nome');
    }
    if (updatePresbiteroDto.nomeConhecido !== undefined) {
      data.nomeConhecido = normalizarOpcional(
        updatePresbiteroDto.nomeConhecido,
      );
    }
    if (updatePresbiteroDto.funcaoParoquial !== undefined) {
      data.funcaoParoquial = updatePresbiteroDto.funcaoParoquial;
    }
    if (updatePresbiteroDto.dataNascimento !== undefined) {
      data.dataNascimento = normalizarData(
        updatePresbiteroDto.dataNascimento,
      );
    }
    if (updatePresbiteroDto.numeroTelefone !== undefined) {
      data.numeroTelefone = normalizarOpcional(
        updatePresbiteroDto.numeroTelefone,
      );
    }
    if (updatePresbiteroDto.tipoTelefone !== undefined) {
      data.tipoTelefone = updatePresbiteroDto.tipoTelefone;
    }
    if (updatePresbiteroDto.email !== undefined) {
      data.email = normalizarOpcional(updatePresbiteroDto.email);
    }
    if (updatePresbiteroDto.observacao !== undefined) {
      data.observacao = normalizarOpcional(
        updatePresbiteroDto.observacao,
      );
    }
    if (updatePresbiteroDto.paroquiaId !== undefined) {
      data.paroquiaId = updatePresbiteroDto.paroquiaId;
    }

    const presbitero = await this.presbiteroRepository.update(id, data);

    return serializePresbiteroResponse(presbitero);
  }

  async remove(id: number): Promise<void> {
    this.validateDeleteAbility('presbitero');

    await this.presbiteroRepository.findByIdOrThrow(id);
    await this.presbiteroRepository.delete(id);
  }

}