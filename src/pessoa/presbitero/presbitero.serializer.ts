import type { Presbitero } from 'neocatecumenal';
import {
  FuncaoParoquialPresbiteroEnum,
  TipoTelefoneEnum,
} from 'neocatecumenal';
import { serializeParoquia } from 'src/paroquia/paroquia.serialize.js';
import { PresbiteroComParoquia } from '../repositories/presbitero.repository.js';

const FUNCOES_PAROQUIAIS = new Set<string>(
  Object.values(FuncaoParoquialPresbiteroEnum),
);

const TIPOS_TELEFONE = new Set<string>(Object.values(TipoTelefoneEnum));

function isFuncaoParoquial(
  valor: string | null | undefined,
): valor is FuncaoParoquialPresbiteroEnum {
  return valor != null && FUNCOES_PAROQUIAIS.has(valor);
}

function isTipoTelefone(
  valor: string | null | undefined,
): valor is TipoTelefoneEnum {
  return valor != null && TIPOS_TELEFONE.has(valor);
}

export function serializePresbiteroResponse(
  presbitero: PresbiteroComParoquia,
): Presbitero {
  const response: Presbitero = {
    id: presbitero.id,
    nome: presbitero.nome,
  };

  if (presbitero.nomeConhecido) {
    response.nomeConhecido = presbitero.nomeConhecido;
  }

  if (presbitero.dataNascimento) {
    response.dataNascimento = presbitero.dataNascimento;
  }

  if (isFuncaoParoquial(presbitero.funcaoParoquial)) {
    response.funcaoParoquial = presbitero.funcaoParoquial;
  }

  if (presbitero.numeroTelefone) {
    response.numeroTelefone = presbitero.numeroTelefone;
  }

  if (isTipoTelefone(presbitero.tipoTelefone)) {
    response.tipoTelefone = presbitero.tipoTelefone;
  }

  if (presbitero.email) {
    response.email = presbitero.email;
  }

  if (presbitero.observacao) {
    response.observacao = presbitero.observacao;
  }

  if (presbitero.paroquia) {
    response.paroquia = serializeParoquia(presbitero.paroquia);
  }

  return response;
}