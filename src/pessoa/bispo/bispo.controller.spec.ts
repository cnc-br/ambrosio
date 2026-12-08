import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BispoController } from './bispo.controller.js';
import { BispoService } from './bispo.service.js';

describe('BispoController', () => {
  let controller: BispoController;
  let service: {
    create: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    service = {
      create: vi.fn(),
      findOne: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    };

    controller = new BispoController(service as unknown as BispoService);
  });

  it('delega a criação para o service com o usuário autenticado', () => {
    const dto = { nome: 'Dom Pedro' };
    service.create.mockReturnValue('criado');

    expect(controller.create(dto, 'usuario-autor')).toBe('criado');
    expect(service.create).toHaveBeenCalledWith(dto, 'usuario-autor');
  });

  it('delega a consulta para o service', () => {
    service.findOne.mockReturnValue('bispo');

    expect(controller.findOne(1)).toBe('bispo');
    expect(service.findOne).toHaveBeenCalledWith(1);
  });

  it('delega a atualização para o service', () => {
    const dto = { observacao: 'Nova' };
    service.update.mockReturnValue('atualizado');

    expect(controller.update(1, dto, 'usuario-editor')).toBe('atualizado');
    expect(service.update).toHaveBeenCalledWith(1, dto, 'usuario-editor');
  });

  it('delega a exclusão para o service', async () => {
    service.remove.mockResolvedValue(undefined);

    await expect(controller.remove(1)).resolves.toBeUndefined();
    expect(service.remove).toHaveBeenCalledWith(1);
  });
});