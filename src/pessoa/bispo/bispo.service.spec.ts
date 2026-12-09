import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import {
  BispoComDiocese,
  BispoRepository,
} from '../repositories/bispo.repository.js';
import { BispoService } from './bispo.service.js';

const endereco = {
  id: 1,
  cep: '14400000',
  logradouro: 'Rua General Telles',
  numero: '351',
  bairro: 'Centro',
  observacao: 'Endereço de teste',
  cidade: {
    id: 1,
    nome: 'Franca',
    estado: {
      id: 1,
      nome: 'São Paulo',
      sigla: 'SP',
      pais: { id: 1, nome: 'Brasil' },
    },
  },
};

const diocese = {
  id: 1,
  descricao: 'Diocese de Franca',
  tipoDiocese: { id: 1, descricao: 'Diocese' },
  endereco,
};

function bispo(overrides: Partial<BispoComDiocese> = {}): BispoComDiocese {
  return {
    id: 1,
    nome: 'Dom Pedro',
    tituloEclesial: 'BISPO',
    dataNascimento: new Date('1960-01-01T00:00:00.000Z'),
    funcaoNaDiocese: 'Bispo diocesano',
    numeroTelefone: '16999999999',
    tipoTelefone: 'WHATSAPP',
    email: 'dom.pedro@example.com',
    observacao: 'Observação',
    pessoaId: null,
    dioceseId: 1,
    diocese,
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-autor',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('BispoService', () => {
  let service: BispoService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    findByIdOrThrow: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    findByPessoaId: ReturnType<typeof vi.fn>;
    findManySemPessoa: ReturnType<typeof vi.fn>;
    findDioceseOrThrow: ReturnType<typeof vi.fn>;
  };
  let ability: { can: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    repository = {
      create: vi.fn(),
      findByIdOrThrow: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findByPessoaId: vi.fn(),
      findManySemPessoa: vi.fn(),
      findDioceseOrThrow: vi.fn().mockResolvedValue(diocese),
    };
    ability = { can: vi.fn().mockReturnValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BispoService,
        { provide: BispoRepository, useValue: repository },
        { provide: CaslAbilityService, useValue: { ability } },
      ],
    }).compile();

    service = module.get<BispoService>(BispoService);
  });

  describe('create', () => {
    it('cria bispo com diocese, textos normalizados e autoria', async () => {
      repository.create.mockResolvedValue(bispo());

      const result = await service.create(
        {
          nome: '  Dom Pedro  ',
          tituloEclesial: 'BISPO',
          dataNascimento: '1960-01-01',
          funcaoNaDiocese: '  Bispo diocesano  ',
          numeroTelefone: '16999999999',
          tipoTelefone: 'WHATSAPP',
          email: 'dom.pedro@example.com',
          observacao: '  Observação  ',
          dioceseId: 1,
        },
        'usuario-autor',
      );

      expect(ability.can).toHaveBeenCalledWith('create', 'bispo');
      expect(repository.findDioceseOrThrow).toHaveBeenCalledWith(1);
      expect(repository.create).toHaveBeenCalledWith({
        nome: 'Dom Pedro',
        tituloEclesial: 'BISPO',
        dataNascimento: new Date('1960-01-01'),
        funcaoNaDiocese: 'Bispo diocesano',
        numeroTelefone: '16999999999',
        tipoTelefone: 'WHATSAPP',
        email: 'dom.pedro@example.com',
        observacao: 'Observação',
        dioceseId: 1,
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
      });
      expect(result).toEqual({
        id: 1,
        nome: 'Dom Pedro',
        tituloEclesial: 'BISPO',
        dataNascimento: new Date('1960-01-01T00:00:00.000Z'),
        funcaoNaDiocese: 'Bispo diocesano',
        numeroTelefone: '16999999999',
        tipoTelefone: 'WHATSAPP',
        email: 'dom.pedro@example.com',
        observacao: 'Observação',
        diocese: expect.objectContaining({ id: 1, descricao: 'Diocese de Franca' }),
      });
    });

    it('cria bispo sem diocese', async () => {
      repository.create.mockResolvedValue(bispo({ dioceseId: null, diocese: null }));

      await service.create({ nome: 'Dom Pedro' }, 'usuario-autor');

      expect(repository.findDioceseOrThrow).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ dioceseId: null }),
      );
    });

    it('propaga erro quando a diocese não existe', async () => {
      repository.findDioceseOrThrow.mockRejectedValue(
        new Error('diocese não encontrada'),
      );

      await expect(
        service.create({ nome: 'Dom Pedro', dioceseId: 99 }, 'usuario-autor'),
      ).rejects.toThrow('diocese não encontrada');

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('rejeita nome vazio após trim', async () => {
      await expect(
        service.create({ nome: '   ' }, 'usuario-autor'),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('rejeita data inválida', async () => {
      await expect(
        service.create(
          { nome: 'Dom Pedro', dataNascimento: 'data-invalida' },
          'usuario-autor',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('ignora pessoaId, paroquiaId, ativo e autoria do payload', async () => {
      repository.create.mockResolvedValue(bispo());
      const payload = {
        nome: 'Dom Pedro',
        dioceseId: 1,
        pessoaId: 10,
        paroquiaId: 3,
        ativo: false,
        cadastradoPorId: 'hacker',
        atualizadoPorId: 'hacker',
      } as never;

      await service.create(payload, 'usuario-autor');

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        }),
      );
      const data = repository.create.mock.calls[0][0];
      expect(data).not.toHaveProperty('pessoaId');
      expect(data).not.toHaveProperty('paroquiaId');
      expect(data).not.toHaveProperty('ativo');
    });

    it('rejeita usuário sem permissão', async () => {
      ability.can.mockReturnValue(false);

      await expect(
        service.create({ nome: 'Dom Pedro' }, 'usuario-autor'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('retorna o bispo serializado', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());

      const result = await service.findOne(1);

      expect(ability.can).toHaveBeenCalledWith('read', 'bispo');
      expect(repository.findByIdOrThrow).toHaveBeenCalledWith(1);
      expect(result).toHaveProperty('diocese');
      expect(result).not.toHaveProperty('pessoaId');
    });

    it('propaga erro quando o registro não existe', async () => {
      repository.findByIdOrThrow.mockRejectedValue(
        new Error('registro não encontrado'),
      );

      await expect(service.findOne(99)).rejects.toThrow(
        'registro não encontrado',
      );
    });
  });

  describe('update', () => {
    it('atualiza somente os campos informados e a autoria', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());
      repository.update.mockResolvedValue(bispo({ observacao: 'Nova' }));

      await service.update(1, { observacao: '  Nova  ' }, 'usuario-editor');

      expect(ability.can).toHaveBeenCalledWith('update', 'bispo');
      expect(repository.update).toHaveBeenCalledWith(1, {
        observacao: 'Nova',
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('atualiza a diocese do bispo', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());
      repository.update.mockResolvedValue(bispo({ dioceseId: 2 }));

      await service.update(1, { dioceseId: 2 }, 'usuario-editor');

      expect(repository.findDioceseOrThrow).toHaveBeenCalledWith(2);
      expect(repository.update).toHaveBeenCalledWith(1, {
        dioceseId: 2,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('permite limpar a diocese com null', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());
      repository.update.mockResolvedValue(bispo({ dioceseId: null, diocese: null }));

      await service.update(1, { dioceseId: null }, 'usuario-editor');

      expect(repository.findDioceseOrThrow).not.toHaveBeenCalled();
      expect(repository.update).toHaveBeenCalledWith(1, {
        dioceseId: null,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('propaga erro quando a diocese não existe', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());
      repository.findDioceseOrThrow.mockRejectedValue(
        new Error('diocese não encontrada'),
      );

      await expect(
        service.update(1, { dioceseId: 99 }, 'usuario-editor'),
      ).rejects.toThrow('diocese não encontrada');

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('não atualiza registro inexistente', async () => {
      repository.findByIdOrThrow.mockRejectedValue(
        new Error('registro não encontrado'),
      );

      await expect(
        service.update(99, { nome: 'Dom Pedro' }, 'usuario-editor'),
      ).rejects.toThrow('registro não encontrado');

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('ignora pessoaId, paroquiaId, ativo e autoria do payload', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());
      repository.update.mockResolvedValue(bispo());
      const payload = {
        nome: 'Dom Pedro',
        dioceseId: 1,
        pessoaId: 10,
        paroquiaId: 3,
        ativo: false,
        cadastradoPorId: 'hacker',
        atualizadoPorId: 'hacker',
      } as never;

      await service.update(1, payload, 'usuario-editor');

      expect(repository.update).toHaveBeenCalledWith(1, {
        nome: 'Dom Pedro',
        dioceseId: 1,
        atualizadoPorId: 'usuario-editor',
      });
    });
  });

  describe('remove', () => {
    it('exclui fisicamente o bispo', async () => {
      repository.findByIdOrThrow.mockResolvedValue(bispo());

      await service.remove(1);

      expect(ability.can).toHaveBeenCalledWith('delete', 'bispo');
      expect(repository.findByIdOrThrow).toHaveBeenCalledWith(1);
      expect(repository.delete).toHaveBeenCalledWith(1);
    });

    it('propaga 404 para registro inexistente sem excluir', async () => {
      repository.findByIdOrThrow.mockRejectedValue(
        new Error('registro não encontrado'),
      );

      await expect(service.remove(99)).rejects.toThrow(
        'registro não encontrado',
      );

      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('rejeita usuário sem permissão', async () => {
      ability.can.mockReturnValue(false);

      await expect(service.remove(1)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.delete).not.toHaveBeenCalled();
    });
  });
});