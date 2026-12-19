/* eslint-disable @typescript-eslint/no-explicit-any */
import { Equipe, Paroquia, Pessoa } from 'neocatecumenal';

export type EquipeResponse = Equipe & {
  numeroEquipeNaComunidade: number;
  responsavelId: number | null;
};

export function serializeEquipeResponse(
  equipe: any,
  pessoas: Pessoa[],
): EquipeResponse {
  return {
    id: equipe.id,
    descricao: equipe.descricao,
    numeroEquipeNaComunidade: equipe.numeroEquipeNaComunidade,
    responsavelId: equipe.responsavelId ?? null,
    tipoEquipe: equipe.tipoEquipe,
    pessoas,
    paroquias:
      equipe.equipeParoquias?.map(
        (vinculo: { paroquia: Paroquia }) => vinculo.paroquia,
      ) ?? [],
    observacao: equipe.observacao,
    createdAt: equipe.createdAt,
    updatedAt: equipe.updatedAt,
  };
}

export function serializeEquipeResponseList(equipes: any[]): EquipeResponse[] {
  return equipes.map((equipe) =>
    serializeEquipeResponse(
      equipe,
      equipe.equipePessoas?.map((ep: any) => ep.pessoa) || [],
    ),
  );
}
