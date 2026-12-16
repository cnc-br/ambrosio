import { Injectable } from '@nestjs/common';
import { ParteEtapaEnum } from 'neocatecumenal';
import { PrismaService } from 'src/prisma.service.js';
import { CreateEtapaDto } from './dto/create-etapa.dto.js';
import { UpdateEtapaDto } from './dto/update-etapa.dto.js';

@Injectable()
export class EtapasService {
  constructor(private prisma: PrismaService) {}

  // ATENCAO: Não confundir esse serviço com as o modulo etapa da comunidade: /src/comunidade/etapa/etapa.service.ts

  create(createEtapaDto: CreateEtapaDto, userId?: string) {
    return this.prisma.etapa.create({
      data: {
        descricao: createEtapaDto.descricao,
        parteEtapa: createEtapaDto.parteEtapa,
        cadastradoPorId: userId ?? null,
        atualizadoPorId: userId ?? null,
      },
    });
  }

  findAll() {
    return this.prisma.etapa.findMany();
  }

  findOne(id: number) {
    return this.prisma.etapa.findFirstOrThrow({
      where: { id: +id },
    });
  }

  update(id: number, updateEtapaDto: UpdateEtapaDto, userId?: string) {
    const data: { descricao?: string; parteEtapa: ParteEtapaEnum } = {
      parteEtapa: updateEtapaDto.parteEtapa,
    };
    if (updateEtapaDto.descricao != null) {
      data.descricao = updateEtapaDto.descricao;
    }

    return this.prisma.etapa.update({
      where: { id },
      data: {
        ...data,
        ...(userId ? { atualizadoPorId: userId } : {}),
      },
    });
  }
}
