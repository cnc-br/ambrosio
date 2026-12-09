import type { Bispo } from 'neocatecumenal';
import { TipoTelefoneEnum, TituloEclesialBispoEnum } from 'neocatecumenal';
import { serializeDiocese } from 'src/diocese/diocese.serialize.js';
import { BispoComDiocese } from '../repositories/bispo.repository.js';

const TITULOS_ECLESIAIS = new Set<string>(
  Object.values(TituloEclesialBispoEnum),
);

const TIPOS_TELEFONE = new Set<string>(Object.values(TipoTelefoneEnum));

function isTituloEclesial(
  valor: string | null | undefined,
): valor is TituloEclesialBispoEnum {
  return valor != null && TITULOS_ECLESIAIS.has(valor);
}

function isTipoTelefone(
  valor: string | null | undefined,
): valor is TipoTelefoneEnum {
  return valor != null && TIPOS_TELEFONE.has(valor);
}

export function serializeBispoResponse(bispo: BispoComDiocese): Bispo {
  const response: Bispo = {
    id: bispo.id,
    nome: bispo.nome,
  };

  if (isTituloEclesial(bispo.tituloEclesial)) {
    response.tituloEclesial = bispo.tituloEclesial;
  }

  if (bispo.dataNascimento) {
    response.dataNascimento = bispo.dataNascimento;
  }

  if (bispo.funcaoNaDiocese) {
    response.funcaoNaDiocese = bispo.funcaoNaDiocese;
  }

  if (bispo.numeroTelefone) {
    response.numeroTelefone = bispo.numeroTelefone;
  }

  if (isTipoTelefone(bispo.tipoTelefone)) {
    response.tipoTelefone = bispo.tipoTelefone;
  }

  if (bispo.email) {
    response.email = bispo.email;
  }

  if (bispo.observacao) {
    response.observacao = bispo.observacao;
  }

  if (bispo.diocese) {
    response.diocese = serializeDiocese(bispo.diocese);
  }

  return response;
}