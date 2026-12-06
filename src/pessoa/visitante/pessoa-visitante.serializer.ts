import type { PessoaVisitante } from 'neocatecumenal';
import { serializeDiocese } from 'src/diocese/diocese.serialize.js';
import { serializeParoquia } from 'src/paroquia/paroquia.serialize.js';
import { PessoaVisitanteComLocal } from '../repositories/pessoa-visitante.repository.js';

export function serializePessoaVisitanteResponse(
  visitante: PessoaVisitanteComLocal,
): PessoaVisitante {
  const response: PessoaVisitante = {
    id: visitante.id,
    nome: visitante.nome,
    descricao: visitante.descricao,
    tipo: visitante.tipo,
    ativo: visitante.ativo,
  };

  if (visitante.paroquia) {
    response.paroquia = serializeParoquia(visitante.paroquia);
  }

  if (visitante.diocese) {
    response.diocese = serializeDiocese(visitante.diocese);
  }

  return response;
}
