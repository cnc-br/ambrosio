import { Injectable } from '@nestjs/common';
import type { Bispo } from 'neocatecumenal';
import { Prisma } from 'src/prisma/generated-client.js';
import { BaseService } from 'src/commons/base.service.js';
import { normalizarData } from 'src/commons/utils/normalizar-data.js';
import {
  normalizarOpcional,
  normalizarTexto,
} from 'src/commons/utils/normalizar-texto.js';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { CreateBispoDto } from './dto/create-bispo.dto.js';
import { UpdateBispoDto } from './dto/update-bispo.dto.js';
import { BispoRepository } from '../repositories/bispo.repository.js';
import { serializeBispoResponse } from './bispo.serializer.js';

@Injectable()
export class BispoService extends BaseService {
  constructor(
    private readonly bispoRepository: BispoRepository,
    abilityService: CaslAbilityService,
  ) {
    super(abilityService);
  }

  async create(createBispoDto: CreateBispoDto, userId: string): Promise<Bispo> {
    this.validateCreateAbility('bispo');

    if (createBispoDto.dioceseId != null) {
      await this.bispoRepository.findDioceseOrThrow(
        createBispoDto.dioceseId,
      );
    }

    const bispo = await this.bispoRepository.create({
      nome: normalizarTexto(createBispoDto.nome, 'nome'),
      tituloEclesial: createBispoDto.tituloEclesial ?? null,
      dataNascimento: normalizarData(createBispoDto.dataNascimento),
      funcaoNaDiocese: normalizarOpcional(
        createBispoDto.funcaoNaDiocese,
      ),
      numeroTelefone: normalizarOpcional(createBispoDto.numeroTelefone),
      tipoTelefone: createBispoDto.tipoTelefone ?? null,
      email: normalizarOpcional(createBispoDto.email),
      observacao: normalizarOpcional(createBispoDto.observacao),
      dioceseId: createBispoDto.dioceseId ?? null,
      cadastradoPorId: userId ?? null,
      atualizadoPorId: userId ?? null,
    });

    return serializeBispoResponse(bispo);
  }

  async findOne(id: number): Promise<Bispo> {
    this.validateReadAbility('bispo');

    const bispo = await this.bispoRepository.findByIdOrThrow(id);

    return serializeBispoResponse(bispo);
  }

  async update(
    id: number,
    updateBispoDto: UpdateBispoDto,
    userId: string,
  ): Promise<Bispo> {
    this.validateUpdateAbility('bispo');

    await this.bispoRepository.findByIdOrThrow(id);

    if (
      updateBispoDto.dioceseId !== undefined &&
      updateBispoDto.dioceseId !== null
    ) {
      await this.bispoRepository.findDioceseOrThrow(
        updateBispoDto.dioceseId,
      );
    }

    const data: Prisma.bispoUncheckedUpdateInput = {
      atualizadoPorId: userId ?? null,
    };

    if (updateBispoDto.nome !== undefined) {
      data.nome = normalizarTexto(updateBispoDto.nome, 'nome');
    }
    if (updateBispoDto.tituloEclesial !== undefined) {
      data.tituloEclesial = updateBispoDto.tituloEclesial;
    }
    if (updateBispoDto.dataNascimento !== undefined) {
      data.dataNascimento = normalizarData(
        updateBispoDto.dataNascimento,
      );
    }
    if (updateBispoDto.funcaoNaDiocese !== undefined) {
      data.funcaoNaDiocese = normalizarOpcional(
        updateBispoDto.funcaoNaDiocese,
      );
    }
    if (updateBispoDto.numeroTelefone !== undefined) {
      data.numeroTelefone = normalizarOpcional(
        updateBispoDto.numeroTelefone,
      );
    }
    if (updateBispoDto.tipoTelefone !== undefined) {
      data.tipoTelefone = updateBispoDto.tipoTelefone;
    }
    if (updateBispoDto.email !== undefined) {
      data.email = normalizarOpcional(updateBispoDto.email);
    }
    if (updateBispoDto.observacao !== undefined) {
      data.observacao = normalizarOpcional(updateBispoDto.observacao);
    }
    if (updateBispoDto.dioceseId !== undefined) {
      data.dioceseId = updateBispoDto.dioceseId;
    }

    const bispo = await this.bispoRepository.update(id, data);

    return serializeBispoResponse(bispo);
  }

  async remove(id: number): Promise<void> {
    this.validateDeleteAbility('bispo');

    await this.bispoRepository.findByIdOrThrow(id);
    await this.bispoRepository.delete(id);
  }

}