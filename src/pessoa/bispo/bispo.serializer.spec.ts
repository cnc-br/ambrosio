import { describe, expect, it } from 'vitest';
import { serializeDiocese } from 'src/diocese/diocese.serialize.js';
import { BispoComDiocese } from '../repositories/bispo.repository.js';
import { serializeBispoResponse } from './bispo.serializer.js';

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
    id: 7,
    nome: 'Dom Pedro',
    tituloEclesial: 'BISPO',
    dataNascimento: new Date('1960-01-01T00:00:00.000Z'),
    funcaoNaDiocese: 'Bispo diocesano',
    numeroTelefone: '16999999999',
    tipoTelefone: 'WHATSAPP',
    email: 'dom.pedro@example.com',
    observacao: 'Observação',
    pessoaId: 10,
    dioceseId: 1,
    diocese,
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-editor',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  };
}

describe('serializeBispoResponse', () => {
  it('retorna os campos públicos e a diocese completa', () => {
    const result = serializeBispoResponse(bispo());

    expect(result).toEqual({
      id: 7,
      nome: 'Dom Pedro',
      tituloEclesial: 'BISPO',
      dataNascimento: new Date('1960-01-01T00:00:00.000Z'),
      funcaoNaDiocese: 'Bispo diocesano',
      numeroTelefone: '16999999999',
      tipoTelefone: 'WHATSAPP',
      email: 'dom.pedro@example.com',
      observacao: 'Observação',
      diocese: serializeDiocese(diocese),
    });
  });

  it('omite campos nulos de um registro incompleto', () => {
    const result = serializeBispoResponse(
      bispo({
        tituloEclesial: null,
        dataNascimento: null,
        funcaoNaDiocese: null,
        numeroTelefone: null,
        tipoTelefone: null,
        email: null,
        observacao: null,
        dioceseId: null,
        diocese: null,
      }),
    );

    expect(result).toEqual({ id: 7, nome: 'Dom Pedro' });
  });

  it('omite enums inválidos vindos do banco', () => {
    const result = serializeBispoResponse(
      bispo({ tituloEclesial: 'PAPA', tipoTelefone: 'FAX' }),
    );

    expect(result).not.toHaveProperty('tituloEclesial');
    expect(result).not.toHaveProperty('tipoTelefone');
  });

  it('não expõe pessoaId, paróquia, origem nem campos de auditoria', () => {
    const result = serializeBispoResponse(bispo());

    expect(result).not.toHaveProperty('pessoaId');
    expect(result).not.toHaveProperty('pessoa');
    expect(result).not.toHaveProperty('dioceseId');
    expect(result).not.toHaveProperty('paroquia');
    expect(result).not.toHaveProperty('origem');
    expect(result).not.toHaveProperty('cadastradoPorId');
    expect(result).not.toHaveProperty('atualizadoPorId');
  });
});