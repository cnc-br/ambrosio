import 'reflect-metadata';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { ParteEtapaEnum, UserRoleEnum } from 'neocatecumenal';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { PrismaService } from 'src/prisma.service.js';
import { AuthGuard } from 'src/auth/auth.guard.js';
import { RoleGuard } from 'src/auth/role/role.guard.js';
import { EtapasController } from './etapas.controller.js';
import { EtapasService } from './etapas.service.js';

const getGuards = (handler: (...args: never[]) => unknown) =>
  (Reflect.getMetadata('__guards__', handler) as object[] | undefined) ?? [];

const getRequiredRoles = (handler: (...args: never[]) => unknown) =>
  Reflect.getMetadata('roles', handler);

const getApiResponses = (
  handler: (...args: never[]) => unknown,
): Record<string, unknown> =>
  (Reflect.getMetadata('swagger/apiResponse', handler) as
    | Record<string, unknown>
    | undefined) ?? {};

describe('EtapasController', () => {
  let controller: EtapasController;
  let create: ReturnType<typeof vi.fn>;
  let findAll: ReturnType<typeof vi.fn>;
  let findOne: ReturnType<typeof vi.fn>;
  let update: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    create = vi.fn();
    findAll = vi.fn();
    findOne = vi.fn();
    update = vi.fn();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EtapasController],
      providers: [
        {
          provide: EtapasService,
          useValue: { create, findAll, findOne, update },
        },
        { provide: JwtService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: CaslAbilityService, useValue: {} },
      ],
    }).compile();

    controller = module.get<EtapasController>(EtapasController);
  });

  it('delega a criação ao service com o CreateEtapaDto e o usuário', async () => {
    const dto = {
      descricao: 'Pré-catecumenato',
      parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
    };
    create.mockResolvedValue({ id: 1, ...dto });

    await controller.create(dto, 'user-1');

    expect(create).toHaveBeenCalledWith(dto, 'user-1');
  });

  it('delega a listagem ao service', async () => {
    findAll.mockResolvedValue([]);

    await controller.findAll();

    expect(findAll).toHaveBeenCalledTimes(1);
  });

  it('delega a busca individual ao service com o id numérico', async () => {
    findOne.mockResolvedValue({});

    await controller.findOne(9);

    expect(findOne).toHaveBeenCalledWith(9);
  });

  it('delega a atualização ao service com o id numérico e o usuário', async () => {
    const dto = { parteEtapa: ParteEtapaEnum.ELEICAO };
    update.mockResolvedValue({ id: 9, ...dto });

    await controller.update(9, dto, 'user-1');

    expect(update).toHaveBeenCalledWith(9, dto, 'user-1');
  });

  it('exige autenticação e o papel ADMIN em POST /etapas', () => {
    expect(getGuards(EtapasController.prototype.create)).toEqual(
      expect.arrayContaining([AuthGuard, RoleGuard]),
    );
    expect(getRequiredRoles(EtapasController.prototype.create)).toEqual([
      UserRoleEnum.ADMIN,
    ]);
  });

  it('exige autenticação e o papel ADMIN em PATCH /etapas/:id', () => {
    expect(getGuards(EtapasController.prototype.update)).toEqual(
      expect.arrayContaining([AuthGuard, RoleGuard]),
    );
    expect(getRequiredRoles(EtapasController.prototype.update)).toEqual([
      UserRoleEnum.ADMIN,
    ]);
  });

  it('mantém GET /etapas e GET /etapas/:id públicos, sem guards nem papel', () => {
    expect(getGuards(EtapasController.prototype.findAll)).toHaveLength(0);
    expect(getRequiredRoles(EtapasController.prototype.findAll)).toBeUndefined();

    expect(getGuards(EtapasController.prototype.findOne)).toHaveLength(0);
    expect(getRequiredRoles(EtapasController.prototype.findOne)).toBeUndefined();
  });

  it('documenta as respostas Swagger do POST /etapas', () => {
    const responses = getApiResponses(EtapasController.prototype.create);

    expect(responses).toHaveProperty('201');
    expect(responses).toHaveProperty('400');
    expect(responses).toHaveProperty('401');
    expect(responses).toHaveProperty('403');
  });

  it('documenta as respostas Swagger do PATCH /etapas/:id', () => {
    const responses = getApiResponses(EtapasController.prototype.update);

    expect(responses).toHaveProperty('200');
    expect(responses).toHaveProperty('400');
    expect(responses).toHaveProperty('406');
    expect(responses).toHaveProperty('404');
    expect(responses).toHaveProperty('401');
    expect(responses).toHaveProperty('403');
  });
});
