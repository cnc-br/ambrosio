import { describe, expect, it } from 'vitest';
import { serializeDiocese } from 'src/diocese/diocese.serialize.js';
import { serializeParoquia } from 'src/paroquia/paroquia.serialize.js';
import { PessoaVisitanteComLocal } from '../repositories/pessoa-visitante.repository.js';
import { serializePessoaVisitanteResponse } from './pessoa-visitante.serializer.js';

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
    id: 7,
    nome: 'Padre João',
    descricao: 'Paróquia São José',
    tipo: 'PADRE',
    ativo: true,
    dioceseId: null,
    paroquiaId: 3,
    diocese: null,
    paroquia,
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-editor',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  };
}

describe('serializePessoaVisitanteResponse', () => {
  it('retorna os campos públicos e a paróquia completa do PADRE', () => {
    const result = serializePessoaVisitanteResponse(visitante());

    expect(result).toEqual({
      id: 7,
      nome: 'Padre João',
      descricao: 'Paróquia São José',
      tipo: 'PADRE',
      ativo: true,
      paroquia: serializeParoquia(paroquia),
    });
    expect(result.diocese).toBeUndefined();
    expect(result.paroquia?.diocese.descricao).toBe('Diocese de Franca');
    expect(result.paroquia?.endereco.cidade.estado.sigla).toBe('SP');
  });

  it('retorna a diocese completa do BISPO e omite a paróquia', () => {
    const result = serializePessoaVisitanteResponse(
      visitante({
        tipo: 'BISPO',
        dioceseId: 1,
        diocese,
        paroquiaId: null,
        paroquia: null,
      }),
    );

    expect(result.diocese).toEqual(serializeDiocese(diocese));
    expect(result.paroquia).toBeUndefined();
    expect(result.diocese?.tipoDiocese.descricao).toBe('Diocese');
  });

  it('não expõe IDs de localização, origem nem campos de auditoria', () => {
    const result = serializePessoaVisitanteResponse(visitante());

    expect(result).not.toHaveProperty('dioceseId');
    expect(result).not.toHaveProperty('paroquiaId');
    expect(result).not.toHaveProperty('origem');
    expect(result).not.toHaveProperty('cadastradoPorId');
    expect(result).not.toHaveProperty('atualizadoPorId');
  });
});
