import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import {
  PresbiteroComParoquia,
  PresbiteroRepository,
} from '../repositories/presbitero.repository.js';
import { PresbiteroService } from './presbitero.service.js';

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

const paroquia = {
  id: 3,
  descricao: 'Paróquia São José',
  endereco,
  diocese,
  setor: {
    id: 1,
    descricao: 'Setor 1',
    ativo: true,
  },
  comunidades: [],
};

function presbitero(
  overrides: Partial<PresbiteroComParoquia> = {},
): PresbiteroComParoquia {
  return {
    id: 1,
    nome: 'Padre João',
    nomeConhecido: 'Pe. João',
    funcaoParoquial: 'PAROCO',
    dataNascimento: new Date('1980-01-01T00:00:00.000Z'),
    numeroTelefone: '16999999999',
    tipoTelefone: 'WHATSAPP',
    email: 'padre.joao@example.com',
    observacao: 'Observação',
    pessoaId: null,
    paroquiaId: 3,
    paroquia,
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-autor',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('PresbiteroService', () => {
  let service: PresbiteroService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    findByIdOrThrow: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    findByPessoaId: ReturnType<typeof vi.fn>;
    findManySemPessoa: ReturnType<typeof vi.fn>;
    findParoquiaOrThrow: ReturnType<typeof vi.fn>;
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
      findParoquiaOrThrow: vi.fn().mockResolvedValue(paroquia),
    };
    ability = { can: vi.fn().mockReturnValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PresbiteroService,
        { provide: PresbiteroRepository, useValue: repository },
        { provide: CaslAbilityService, useValue: { ability } },
      ],
    }).compile();

    service = module.get<PresbiteroService>(PresbiteroService);
  });

  describe('create', () => {
    it('cria presbítero com paróquia, textos normalizados e autoria', async () => {
      repository.create.mockResolvedValue(presbitero());

      const result = await service.create(
        {
          nome: '  Padre João  ',
          nomeConhecido: '  Pe. João  ',
          funcaoParoquial: 'PAROCO',
          dataNascimento: '1980-01-01',
          numeroTelefone: '16999999999',
          tipoTelefone: 'WHATSAPP',
          email: 'padre.joao@example.com',
          observacao: '  Observação  ',
          paroquiaId: 3,
        },
        'usuario-autor',
      );

      expect(ability.can).toHaveBeenCalledWith('create', 'presbitero');
      expect(repository.findParoquiaOrThrow).toHaveBeenCalledWith(3);
      expect(repository.create).toHaveBeenCalledWith({
        nome: 'Padre João',
        nomeConhecido: 'Pe. João',
        funcaoParoquial: 'PAROCO',
        dataNascimento: new Date('1980-01-01'),
        numeroTelefone: '16999999999',
        tipoTelefone: 'WHATSAPP',
        email: 'padre.joao@example.com',
        observacao: 'Observação',
        paroquiaId: 3,
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
      });
      expect(result).toEqual({
        id: 1,
        nome: 'Padre João',
        nomeConhecido: 'Pe. João',
        dataNascimento: new Date('1980-01-01T00:00:00.000Z'),
        funcaoParoquial: 'PAROCO',
        numeroTelefone: '16999999999',
        tipoTelefone: 'WHATSAPP',
        email: 'padre.joao@example.com',
        observacao: 'Observação',
        paroquia: expect.objectContaining({
          id: 3,
          descricao: 'Paróquia São José',
        }),
      });
    });

    it('cria presbítero sem paróquia', async () => {
      repository.create.mockResolvedValue(
        presbitero({ paroquiaId: null, paroquia: null }),
      );

      await service.create({ nome: 'Padre João' }, 'usuario-autor');

      expect(repository.findParoquiaOrThrow).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ paroquiaId: null }),
      );
    });

    it('propaga erro quando a paróquia não existe', async () => {
      repository.findParoquiaOrThrow.mockRejectedValue(
        new Error('paróquia não encontrada'),
      );

      await expect(
        service.create(
          { nome: 'Padre João', paroquiaId: 99 },
          'usuario-autor',
        ),
      ).rejects.toThrow('paróquia não encontrada');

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
          { nome: 'Padre João', dataNascimento: 'data-invalida' },
          'usuario-autor',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('ignora pessoaId, dioceseId, ativo e autoria do payload', async () => {
      repository.create.mockResolvedValue(presbitero());
      const payload = {
        nome: 'Padre João',
        paroquiaId: 3,
        pessoaId: 10,
        dioceseId: 1,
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
      expect(data).not.toHaveProperty('dioceseId');
      expect(data).not.toHaveProperty('ativo');
    });

    it('rejeita usuário sem permissão', async () => {
      ability.can.mockReturnValue(false);

      await expect(
        service.create({ nome: 'Padre João' }, 'usuario-autor'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('retorna o presbítero serializado', async () => {
      repository.findByIdOrThrow.mockResolvedValue(presbitero());

      const result = await service.findOne(1);

      expect(ability.can).toHaveBeenCalledWith('read', 'presbitero');
      expect(repository.findByIdOrThrow).toHaveBeenCalledWith(1);
      expect(result).toHaveProperty('paroquia');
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
      repository.findByIdOrThrow.mockResolvedValue(presbitero());
      repository.update.mockResolvedValue(presbitero({ observacao: 'Nova' }));

      await service.update(1, { observacao: '  Nova  ' }, 'usuario-editor');

      expect(ability.can).toHaveBeenCalledWith('update', 'presbitero');
      expect(repository.update).toHaveBeenCalledWith(1, {
        observacao: 'Nova',
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('atualiza a paróquia de trabalho', async () => {
      repository.findByIdOrThrow.mockResolvedValue(presbitero());
      repository.update.mockResolvedValue(
        presbitero({ paroquiaId: 4 }),
      );

      await service.update(1, { paroquiaId: 4 }, 'usuario-editor');

      expect(repository.findParoquiaOrThrow).toHaveBeenCalledWith(4);
      expect(repository.update).toHaveBeenCalledWith(1, {
        paroquiaId: 4,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('permite limpar a paróquia com null', async () => {
      repository.findByIdOrThrow.mockResolvedValue(presbitero());
      repository.update.mockResolvedValue(
        presbitero({ paroquiaId: null, paroquia: null }),
      );

      await service.update(1, { paroquiaId: null }, 'usuario-editor');

      expect(repository.findParoquiaOrThrow).not.toHaveBeenCalled();
      expect(repository.update).toHaveBeenCalledWith(1, {
        paroquiaId: null,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('propaga erro quando a paróquia não existe', async () => {
      repository.findByIdOrThrow.mockResolvedValue(presbitero());
      repository.findParoquiaOrThrow.mockRejectedValue(
        new Error('paróquia não encontrada'),
      );

      await expect(
        service.update(1, { paroquiaId: 99 }, 'usuario-editor'),
      ).rejects.toThrow('paróquia não encontrada');

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('não atualiza registro inexistente', async () => {
      repository.findByIdOrThrow.mockRejectedValue(
        new Error('registro não encontrado'),
      );

      await expect(
        service.update(99, { nome: 'Padre João' }, 'usuario-editor'),
      ).rejects.toThrow('registro não encontrado');

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('ignora pessoaId, dioceseId, ativo e autoria do payload', async () => {
      repository.findByIdOrThrow.mockResolvedValue(presbitero());
      repository.update.mockResolvedValue(presbitero());
      const payload = {
        nome: 'Padre João',
        paroquiaId: 3,
        pessoaId: 10,
        dioceseId: 1,
        ativo: false,
        cadastradoPorId: 'hacker',
        atualizadoPorId: 'hacker',
      } as never;

      await service.update(1, payload, 'usuario-editor');

      expect(repository.update).toHaveBeenCalledWith(1, {
        nome: 'Padre João',
        paroquiaId: 3,
        atualizadoPorId: 'usuario-editor',
      });
    });
  });

  describe('remove', () => {
    it('exclui fisicamente o presbítero', async () => {
      repository.findByIdOrThrow.mockResolvedValue(presbitero());

      await service.remove(1);

      expect(ability.can).toHaveBeenCalledWith('delete', 'presbitero');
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