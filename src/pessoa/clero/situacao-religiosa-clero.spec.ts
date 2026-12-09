import { describe, expect, it } from 'vitest';
import { resolverTabelaClero } from './situacao-religiosa-clero.js';

describe('resolverTabelaClero', () => {
  it.each([
    ['Bispo', 'bispo'],
    ['Papa', 'bispo'],
    ['Cardeal', 'bispo'],
    ['Presbítero', 'presbitero'],
    ['Diácono', 'presbitero'],
  ] as const)('mapeia %s para %s', (descricao, tabela) => {
    expect(resolverTabelaClero(descricao)).toBe(tabela);
  });

  it.each([
    'BISPO',
    'bIsPo',
    '  Bispo  ',
    'PAPA',
    'CARDEAL',
    'PRESBÍTERO',
    'PRESBITERO',
    'DIÁCONO',
    'diacono',
  ])('normaliza caixa, espaços e acentos (%s)', (descricao) => {
    expect(resolverTabelaClero(descricao)).not.toBeNull();
  });

  it.each(['Arcebispo', 'Leigo', 'Sem Religião', '', '   '])(
    'não mapeia %s',
    (descricao) => {
      expect(resolverTabelaClero(descricao)).toBeNull();
    },
  );

  it.each([undefined, null])('retorna null para %s', (descricao) => {
    expect(resolverTabelaClero(descricao)).toBeNull();
  });
});