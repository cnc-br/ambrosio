import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CaslAbilityService } from 'src/casl/casl-ability/casl-ability.service.js';
import { CreatePessoaVisitanteDto } from './dto/create-pessoa-visitante.dto.js';
import { UpdatePessoaVisitanteDto } from './dto/update-pessoa-visitante.dto.js';
import {
  PessoaVisitanteComLocal,
  PessoaVisitanteRepository,
} from '../repositories/pessoa-visitante.repository.js';
import { PessoaVisitanteService } from './pessoa-visitante.service.js';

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
  descricao: 'Arquidiocese de São Paulo',
  tipoDiocese: { id: 1, descricao: 'Arquidiocese' },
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
    regiaoId: 1,
    cadastradoPorId: null,
    atualizadoPorId: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
  comunidades: [],
};

function visitante(
  overrides: Partial<PessoaVisitanteComLocal> = {},
): PessoaVisitanteComLocal {
  return {
    id: 1,
    nome: 'Padre João',
    descricao: 'Diocese de São Paulo',
    tipo: 'PADRE',
    ativo: true,
    dioceseId: null,
    paroquiaId: 3,
    diocese: null,
    paroquia,
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-autor',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

const bispo = (overrides: Partial<PessoaVisitanteComLocal> = {}) =>
  visitante({
    tipo: 'BISPO',
    dioceseId: 1,
    diocese,
    paroquiaId: null,
    paroquia: null,
    ...overrides,
  });

describe('PessoaVisitanteService', () => {
  let service: PessoaVisitanteService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    findAtivoPorIdOrThrow: ReturnType<typeof vi.fn>;
    findPorId: ReturnType<typeof vi.fn>;
    updatePorId: ReturnType<typeof vi.fn>;
    findDioceseOrThrow: ReturnType<typeof vi.fn>;
    findParoquiaOrThrow: ReturnType<typeof vi.fn>;
  };
  let ability: { can: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    repository = {
      create: vi.fn(),
      findAtivoPorIdOrThrow: vi.fn(),
      findPorId: vi.fn(),
      updatePorId: vi.fn(),
      findDioceseOrThrow: vi.fn().mockResolvedValue({ id: 1 }),
      findParoquiaOrThrow: vi.fn().mockResolvedValue({ id: 3 }),
    };
    ability = { can: vi.fn().mockReturnValue(true) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PessoaVisitanteService,
        { provide: PessoaVisitanteRepository, useValue: repository },
        { provide: CaslAbilityService, useValue: { ability } },
      ],
    }).compile();

    service = module.get<PessoaVisitanteService>(PessoaVisitanteService);
  });

  describe('create', () => {
    it('cria PADRE com paróquia, textos normalizados e autoria', async () => {
      repository.create.mockResolvedValue(visitante());

      const result = await service.create(
        {
          nome: '  Padre João  ',
          descricao: '  Diocese de São Paulo  ',
          tipo: 'PADRE',
          paroquiaId: 3,
        },
        'usuario-autor',
      );

      expect(ability.can).toHaveBeenCalledWith('create', 'pessoaVisitante');
      expect(repository.findParoquiaOrThrow).toHaveBeenCalledWith(3);
      expect(repository.findDioceseOrThrow).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith({
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        dioceseId: null,
        paroquiaId: 3,
        cadastradoPorId: 'usuario-autor',
        atualizadoPorId: 'usuario-autor',
      });
      expect(result).toEqual({
        id: 1,
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        ativo: true,
        paroquia: expect.objectContaining({
          id: 3,
          descricao: 'Paróquia São José',
        }),
      });
      expect(result.diocese).toBeUndefined();
    });

    it('cria BISPO com diocese e sem paróquia', async () => {
      repository.create.mockResolvedValue(bispo());

      await service.create(
        {
          nome: 'Dom Pedro',
          descricao: 'Arquidiocese de São Paulo',
          tipo: 'BISPO',
          dioceseId: 1,
        },
        'usuario-autor',
      );

      expect(repository.findDioceseOrThrow).toHaveBeenCalledWith(1);
      expect(repository.findParoquiaOrThrow).not.toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: 'BISPO',
          dioceseId: 1,
          paroquiaId: null,
        }),
      );
    });

    it.each([
      ['BISPO', undefined, 'dioceseId'],
      ['BISPO', 3, 'paroquiaId'],
      ['PADRE', undefined, 'paroquiaId'],
      ['PADRE', 1, 'dioceseId'],
    ] as const)(
      'rejeita %s com localização incoerente (%s)',
      async (tipo, localizacaoId, campo) => {
        const payload =
          campo === 'dioceseId'
            ? { tipo, dioceseId: localizacaoId }
            : { tipo, paroquiaId: localizacaoId };

        await expect(
          service.create(
            {
              nome: 'Visitante',
              descricao: 'Local',
              ...payload,
            } as CreatePessoaVisitanteDto,
            'usuario-autor',
          ),
        ).rejects.toBeInstanceOf(BadRequestException);

        expect(repository.create).not.toHaveBeenCalled();
      },
    );

    it('rejeita BISPO com paróquia informada', async () => {
      await expect(
        service.create(
          {
            nome: 'Dom Pedro',
            descricao: 'Arquidiocese',
            tipo: 'BISPO',
            dioceseId: 1,
            paroquiaId: 3,
          },
          'usuario-autor',
        ),
      ).rejects.toThrow(
        "O campo 'paroquiaId' não é permitido para pessoa visitante do tipo BISPO.",
      );

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('rejeita PADRE com diocese informada', async () => {
      await expect(
        service.create(
          {
            nome: 'Padre João',
            descricao: 'Paróquia',
            tipo: 'PADRE',
            dioceseId: 1,
            paroquiaId: 3,
          },
          'usuario-autor',
        ),
      ).rejects.toThrow(
        "O campo 'dioceseId' não é permitido para pessoa visitante do tipo PADRE.",
      );

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('propaga 404 quando a diocese informada não existe', async () => {
      repository.findDioceseOrThrow.mockRejectedValue(
        new Error('diocese não encontrada'),
      );

      await expect(
        service.create(
          {
            nome: 'Dom Pedro',
            descricao: 'Arquidiocese',
            tipo: 'BISPO',
            dioceseId: 99,
          },
          'usuario-autor',
        ),
      ).rejects.toThrow('diocese não encontrada');

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('propaga 404 quando a paróquia informada não existe', async () => {
      repository.findParoquiaOrThrow.mockRejectedValue(
        new Error('paróquia não encontrada'),
      );

      await expect(
        service.create(
          {
            nome: 'Padre João',
            descricao: 'Paróquia',
            tipo: 'PADRE',
            paroquiaId: 99,
          },
          'usuario-autor',
        ),
      ).rejects.toThrow('paróquia não encontrada');

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('ignora ativo e autoria enviados no payload', async () => {
      repository.create.mockResolvedValue(visitante());
      const payload = {
        nome: 'Padre João',
        descricao: 'Diocese de São Paulo',
        tipo: 'PADRE',
        paroquiaId: 3,
        ativo: false,
        cadastradoPorId: 'hacker',
        atualizadoPorId: 'hacker',
      } as CreatePessoaVisitanteDto;

      await service.create(payload, 'usuario-autor');

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          cadastradoPorId: 'usuario-autor',
          atualizadoPorId: 'usuario-autor',
        }),
      );
      expect(repository.create.mock.calls[0][0]).not.toHaveProperty('ativo');
    });

    it('rejeita texto vazio após trim', async () => {
      await expect(
        service.create(
          {
            nome: '   ',
            descricao: 'Diocese',
            tipo: 'PADRE',
            paroquiaId: 3,
          },
          'usuario-autor',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(repository.create).not.toHaveBeenCalled();
    });

    it('rejeita usuário sem permissão', async () => {
      ability.can.mockReturnValue(false);

      await expect(
        service.create(
          {
            nome: 'Padre João',
            descricao: 'Diocese',
            tipo: 'PADRE',
            paroquiaId: 3,
          },
          'usuario-autor',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('retorna o registro ativo serializado com localização', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());

      const result = await service.findOne(1);

      expect(ability.can).toHaveBeenCalledWith('read', 'pessoaVisitante');
      expect(repository.findAtivoPorIdOrThrow).toHaveBeenCalledWith(1);
      expect(result).not.toHaveProperty('origem');
      expect(result.paroquia).toEqual(
        expect.objectContaining({ id: 3, descricao: 'Paróquia São José' }),
      );
    });

    it('propaga erro quando o registro não existe ou está inativo', async () => {
      repository.findAtivoPorIdOrThrow.mockRejectedValue(
        new Error('registro não encontrado'),
      );

      await expect(service.findOne(99)).rejects.toThrow(
        'registro não encontrado',
      );
    });
  });

  describe('update', () => {
    it('atualiza somente os campos informados e a autoria', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());
      repository.updatePorId.mockResolvedValue(
        visitante({ descricao: 'Paróquia de Campinas' }),
      );

      await service.update(
        1,
        { descricao: '  Paróquia de Campinas  ' },
        'usuario-editor',
      );

      expect(ability.can).toHaveBeenCalledWith('update', 'pessoaVisitante');
      expect(repository.updatePorId).toHaveBeenCalledWith(1, {
        descricao: 'Paróquia de Campinas',
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('atualiza a localização do PADRE', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());
      repository.updatePorId.mockResolvedValue(
        visitante({
          paroquiaId: 4,
          paroquia: { ...paroquia, id: 4, descricao: 'Paróquia Nova' },
        }),
      );

      await service.update(1, { paroquiaId: 4 }, 'usuario-editor');

      expect(repository.findParoquiaOrThrow).toHaveBeenCalledWith(4);
      expect(repository.updatePorId).toHaveBeenCalledWith(1, {
        paroquiaId: 4,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('permite trocar PADRE para BISPO informando diocese e limpando paróquia', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());
      repository.updatePorId.mockResolvedValue(bispo());

      await service.update(
        1,
        { tipo: 'BISPO', dioceseId: 1, paroquiaId: null },
        'usuario-editor',
      );

      expect(repository.findDioceseOrThrow).toHaveBeenCalledWith(1);
      expect(repository.updatePorId).toHaveBeenCalledWith(1, {
        tipo: 'BISPO',
        dioceseId: 1,
        paroquiaId: null,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('rejeita troca para BISPO sem limpar a paróquia', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());

      await expect(
        service.update(
          1,
          { tipo: 'BISPO', dioceseId: 1 },
          'usuario-editor',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(repository.updatePorId).not.toHaveBeenCalled();
    });

    it('rejeita localização incoerente com o tipo atual', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());

      await expect(
        service.update(1, { dioceseId: 1 }, 'usuario-editor'),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(repository.updatePorId).not.toHaveBeenCalled();
    });

    it('ignora ativo e autoria enviados no payload', async () => {
      repository.findAtivoPorIdOrThrow.mockResolvedValue(visitante());
      repository.updatePorId.mockResolvedValue(visitante());
      const payload = {
        nome: 'Padre João',
        ativo: false,
        cadastradoPorId: 'hacker',
        atualizadoPorId: 'hacker',
      } as UpdatePessoaVisitanteDto;

      await service.update(1, payload, 'usuario-editor');

      expect(repository.updatePorId).toHaveBeenCalledWith(1, {
        nome: 'Padre João',
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('não atualiza registro inexistente ou inativo', async () => {
      repository.findAtivoPorIdOrThrow.mockRejectedValue(
        new Error('registro não encontrado'),
      );

      await expect(
        service.update(99, { nome: 'Padre João' }, 'usuario-editor'),
      ).rejects.toThrow('registro não encontrado');

      expect(repository.updatePorId).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('faz exclusão lógica do registro ativo', async () => {
      repository.findPorId.mockResolvedValue(visitante());
      repository.updatePorId.mockResolvedValue(visitante({ ativo: false }));

      await service.remove(1, 'usuario-editor');

      expect(ability.can).toHaveBeenCalledWith('delete', 'pessoaVisitante');
      expect(repository.updatePorId).toHaveBeenCalledWith(1, {
        ativo: false,
        atualizadoPorId: 'usuario-editor',
      });
    });

    it('é idempotente para registro já inativo', async () => {
      repository.findPorId.mockResolvedValue(visitante({ ativo: false }));

      await expect(
        service.remove(1, 'usuario-editor'),
      ).resolves.toBeUndefined();

      expect(repository.updatePorId).not.toHaveBeenCalled();
    });

    it('responde 404 para registro inexistente', async () => {
      repository.findPorId.mockResolvedValue(null);

      await expect(service.remove(99, 'usuario-editor')).rejects.toThrow(
        new NotFoundException(
          "O registro de 'Pessoa Visitante' não foi encontrado.",
        ),
      );

      expect(repository.updatePorId).not.toHaveBeenCalled();
    });
  });
});
