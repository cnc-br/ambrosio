export type TabelaClero = 'bispo' | 'presbitero';

const MAPEAMENTO_CLERO: Record<string, TabelaClero> = {
  bispo: 'bispo',
  papa: 'bispo',
  cardeal: 'bispo',
  presbitero: 'presbitero',
  diacono: 'presbitero',
};

function normalizar(descricao: string): string {
  return descricao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Resolve a tabela de clero correspondente à descrição da situação religiosa.
 * O mapeamento é textual e isolado aqui para facilitar a futura troca de
 * `situacaoReligiosa` por um enum fixo.
 *
 * `Arcebispo` e as demais descrições não geram registro de clero.
 */
export function resolverTabelaClero(
  descricao?: string | null,
): TabelaClero | null {
  if (descricao == null) {
    return null;
  }

  return MAPEAMENTO_CLERO[normalizar(descricao)] ?? null;
}