import {
  serializeEquipeResponse,
  serializeEquipeResponseList,
} from './equipe.serializer.js';

describe('equipe serializer', () => {
  const tipoEquipe = { id: 1, descricao: 'Catequista' };
  const paroquia = {
    id: 10,
    descricao: 'Paróquia São José',
    endereco: {},
    diocese: {},
    setor: {},
  };
  const equipe = {
    id: 1,
    descricao: 'Equipe',
    numeroEquipeNaComunidade: 2,
    responsavelId: 7,
    tipoEquipe,
    observacao: 'observação',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-02'),
    equipePessoas: [{ pessoa: { id: 2, nome: 'Pessoa' } }],
    equipeParoquias: [{ paroquia }],
    cadastradoPorId: 'usuario-autor',
    atualizadoPorId: 'usuario-autor',
  };

  it('serializa a equipe com pessoas e paróquias, sem expor auditoria', () => {
    const result = serializeEquipeResponse(equipe, [{ id: 2 }] as never);

    expect(result).toMatchObject({
      id: 1,
      descricao: 'Equipe',
      numeroEquipeNaComunidade: 2,
      responsavelId: 7,
      tipoEquipe,
      pessoas: [{ id: 2 }],
      paroquias: [paroquia],
      observacao: 'observação',
    });
    expect(result).not.toHaveProperty('cadastradoPorId');
    expect(result).not.toHaveProperty('atualizadoPorId');
  });

  it('serializa lista usando as pessoas dos vínculos', () => {
    const result = serializeEquipeResponseList([equipe]);

    expect(result).toHaveLength(1);
    expect(result[0].pessoas).toEqual([{ id: 2, nome: 'Pessoa' }]);
    expect(result[0].paroquias).toEqual([paroquia]);
  });

  it('usa array vazio quando a equipe não tem paróquias', () => {
    const result = serializeEquipeResponse(
      { ...equipe, equipeParoquias: undefined },
      [],
    );

    expect(result.paroquias).toEqual([]);
  });

  it('serializa responsavelId nulo em equipe legada', () => {
    const result = serializeEquipeResponse(
      { ...equipe, responsavelId: null },
      [],
    );

    expect(result.responsavelId).toBeNull();
  });
});
