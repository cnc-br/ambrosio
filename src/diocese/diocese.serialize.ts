import { Diocese } from 'neocatecumenal';
import { serializeEndereco } from 'src/commons/utils/serializers/serializerEndereco.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeDiocese(diocese: any): Diocese {
  return {
    id: diocese.id,
    descricao: diocese.descricao,
    tipoDiocese: {
      id: diocese.tipoDiocese.id,
      descricao: diocese.tipoDiocese.descricao,
    },
    endereco: serializeEndereco(diocese.endereco),
  };
}
