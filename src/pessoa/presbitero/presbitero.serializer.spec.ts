import { describe, expect, it } from 'vitest';
import { serializeParoquia } from 'src/paroquia/paroquia.serialize.js';
import { PresbiteroComParoquia } from '../repositories/presbitero.repository.js';
import { serializePresbiteroResponse } from './presbitero.serializer.js';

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
    id: 7,
    nome: 'Padre João',
    nomeConhecido: 'Pe. João',
    funcaoParoquial: 'PAROCO',
    dataNascimento: new Date('1980-01-01T00:00:00.000Z'),
    numeroTelefone: '16999999999',
    tipoTelefone: 'WHATSAPP',
    email: 'padre.joao@example.com',
    observacao: 'Observação',
    pessoaId: 10,
    paroquiaId: 3,
    paroquia,
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-editor',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  };
}

describe('serializePresbiteroResponse', () => {
  it('retorna os campos públicos e a paróquia completa', () => {
    const result = serializePresbiteroResponse(presbitero());

    expect(result).toEqual({
      id: 7,
      nome: 'Padre João',
      nomeConhecido: 'Pe. João',
      dataNascimento: new Date('1980-01-01T00:00:00.000Z'),
      funcaoParoquial: 'PAROCO',
      numeroTelefone: '16999999999',
      tipoTelefone: 'WHATSAPP',
      email: 'padre.joao@example.com',
      observacao: 'Observação',
      paroquia: serializeParoquia(paroquia),
    });
  });

  it('omite campos nulos de um registro incompleto', () => {
    const result = serializePresbiteroResponse(
      presbitero({
        nomeConhecido: null,
        funcaoParoquial: null,
        dataNascimento: null,
        numeroTelefone: null,
        tipoTelefone: null,
        email: null,
        observacao: null,
        paroquiaId: null,
        paroquia: null,
      }),
    );

    expect(result).toEqual({ id: 7, nome: 'Padre João' });
  });

  it('omite enums inválidos vindos do banco', () => {
    const result = serializePresbiteroResponse(
      presbitero({ funcaoParoquial: 'BISPO', tipoTelefone: 'FAX' }),
    );

    expect(result).not.toHaveProperty('funcaoParoquial');
    expect(result).not.toHaveProperty('tipoTelefone');
  });

  it('não expõe pessoaId, diocese, origem nem campos de auditoria', () => {
    const result = serializePresbiteroResponse(presbitero());

    expect(result).not.toHaveProperty('pessoaId');
    expect(result).not.toHaveProperty('pessoa');
    expect(result).not.toHaveProperty('paroquiaId');
    expect(result).not.toHaveProperty('diocese');
    expect(result).not.toHaveProperty('origem');
    expect(result).not.toHaveProperty('cadastradoPorId');
    expect(result).not.toHaveProperty('atualizadoPorId');
  });
});