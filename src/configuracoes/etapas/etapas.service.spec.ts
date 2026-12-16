import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ParteEtapaEnum } from 'neocatecumenal';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from 'src/prisma.service.js';
import { EtapasService } from './etapas.service.js';

describe('EtapasService', () => {
  let service: EtapasService;
  let create: ReturnType<typeof vi.fn>;
  let findMany: ReturnType<typeof vi.fn>;
  let findFirstOrThrow: ReturnType<typeof vi.fn>;
  let update: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    create = vi.fn();
    findMany = vi.fn();
    findFirstOrThrow = vi.fn();
    update = vi.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EtapasService,
        {
          provide: PrismaService,
          useValue: {
            etapa: { create, findMany, findFirstOrThrow, update },
          },
        },
      ],
    }).compile();

    service = module.get<EtapasService>(EtapasService);
  });

  it('persiste descricao, parteEtapa e autoria ao criar uma etapa', async () => {
    const etapaCriada = {
      id: 1,
      descricao: 'Pré-catecumenato',
      parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
      createdAt: new Date('2026-12-16T10:00:00.000Z'),
      updatedAt: new Date('2026-12-16T10:00:00.000Z'),
    };
    create.mockResolvedValue(etapaCriada);

    const resultado = await service.create(
      {
        descricao: 'Pré-catecumenato',
        parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
      },
      'user-1',
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        descricao: 'Pré-catecumenato',
        parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
        cadastradoPorId: 'user-1',
        atualizadoPorId: 'user-1',
      },
    });
    expect(resultado).toEqual(etapaCriada);
  });

  it('atualiza parteEtapa e descricao gravando apenas atualizadoPorId', async () => {
    const etapaAtualizada = {
      id: 2,
      descricao: 'Catecumenato',
      parteEtapa: ParteEtapaEnum.CATECUMENATO,
    };
    update.mockResolvedValue(etapaAtualizada);

    const resultado = await service.update(
      2,
      {
        descricao: 'Catecumenato',
        parteEtapa: ParteEtapaEnum.CATECUMENATO,
      },
      'user-2',
    );

    expect(update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: {
        parteEtapa: ParteEtapaEnum.CATECUMENATO,
        descricao: 'Catecumenato',
        atualizadoPorId: 'user-2',
      },
    });
    expect(resultado).toEqual(etapaAtualizada);
  });

  it('não envia descricao ao atualizar somente parteEtapa', async () => {
    update.mockResolvedValue({ id: 2 });

    await service.update(
      2,
      { parteEtapa: ParteEtapaEnum.ELEICAO },
      'user-2',
    );

    expect(update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: {
        parteEtapa: ParteEtapaEnum.ELEICAO,
        atualizadoPorId: 'user-2',
      },
    });
  });

  it('propaga o erro do Prisma ao atualizar etapa inexistente', async () => {
    const erro = new Error('Registro não encontrado');
    update.mockRejectedValue(erro);

    await expect(
      service.update(
        999,
        { parteEtapa: ParteEtapaEnum.ELEICAO },
        'user-2',
      ),
    ).rejects.toThrow(erro);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 999 } }),
    );
  });
});
