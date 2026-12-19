export const LIMITE_DESCRICAO_EQUIPE = 200;

export type DadosDescricaoEquipe = {
  paroquia: string;
  numeroDaComunidade: number;
  numeroEquipeNaComunidade: number;
  nomeResponsavel: string;
};

export class DescricaoEquipeExcedidaError extends Error {
  constructor(public readonly descricao: string) {
    super(
      `A descrição da equipe excede ${LIMITE_DESCRICAO_EQUIPE} caracteres: ${descricao}`,
    );
    this.name = 'DescricaoEquipeExcedidaError';
  }
}

/**
 * Monta a descrição da equipe a partir dos dados do domínio.
 *
 * Formato: "{paróquia} - Com. {número da comunidade} - Equipe {número da equipe} - (Responsável: {nome})"
 */
export function montarDescricaoEquipe({
  paroquia,
  numeroDaComunidade,
  numeroEquipeNaComunidade,
  nomeResponsavel,
}: DadosDescricaoEquipe): string {
  const descricao = `${paroquia} - Com. ${numeroDaComunidade} - Equipe ${numeroEquipeNaComunidade} - (Responsável: ${nomeResponsavel})`;

  if (descricao.length > LIMITE_DESCRICAO_EQUIPE) {
    throw new DescricaoEquipeExcedidaError(descricao);
  }

  return descricao;
}
