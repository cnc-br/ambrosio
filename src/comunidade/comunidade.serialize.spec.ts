import serializeComunidadeResponse from './comunidade.serialize.js';

describe('serializeComunidadeResponse - carismas', () => {
  const baseComunidade = {
    id: 1,
    numeroDaComunidade: 1,
    quantidadeMembros: 10,
    observacao: null,
    etapa: null,
    comunidadeEtapas: [],
    paroquia: {
      id: 1,
      descricao: 'Paróquia Teste',
      endereco: null,
      diocese: {
        id: 1,
        descricao: 'Diocese',
        tipoDioceseId: 1,
        tipoDiocese: { id: 1, descricao: 'Arquidiocese' },
        endereco: null,
      },
    },
  };

  const mapaPessoas = new Map([
    ['uuid-joao', { id: 2, externalId: 'uuid-joao', nome: 'João' }],
    ['uuid-maria', { id: 3, externalId: 'uuid-maria', nome: 'Maria' }],
    ['uuid-pedro', { id: 4, externalId: 'uuid-pedro', nome: 'Pedro' }],
  ]);

  const pessoaResponsavel =
    (id, externalId, carisma) =>
    ({
      id,
      externalId,
      pessoaCarismas: [carisma],
      casamentosComoMarido: [],
      casamentosComoMulher: [],
    });

  it('produz o array carismas agregado por carisma com pessoas preenchidas', () => {
    const responsavel = {
      id: 1,
      descricao: 'Responsável',
      tipo: 'VINCULADO',
      casalAndaJunto: true,
    };
    const coResponsavel = {
      id: 11,
      descricao: 'Co-Responsável',
      tipo: 'VINCULADO',
      casalAndaJunto: true,
    };

    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [
        {
          pessoa: pessoaResponsavel(2, 'uuid-joao', {
            carisma: responsavel,
          }),
        },
        {
          pessoa: pessoaResponsavel(3, 'uuid-maria', {
            carisma: coResponsavel,
          }),
        },
      ],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    expect(Array.isArray(result.carismas)).toBe(true);
    expect(result.carismas).toHaveLength(2);

    const res = result.carismas.find((c) => c.id === 1);
    expect(res).toMatchObject({ id: 1, descricao: 'Responsável', tipo: 'VINCULADO' });
    expect(res.pessoas).toHaveLength(1);
    expect(res.pessoas[0]).toMatchObject({
      id: 2,
      externalId: 'uuid-joao',
      nome: 'João',
      casal: false,
    });
    expect(res.pessoas[0].conjuge).toBeUndefined();

    const coRes = result.carismas.find((c) => c.id === 11);
    expect(coRes).toMatchObject({ id: 11, descricao: 'Co-Responsável', tipo: 'VINCULADO' });
    expect(coRes.pessoas).toHaveLength(1);
    expect(coRes.pessoas[0]).toMatchObject({
      id: 3,
      externalId: 'uuid-maria',
      nome: 'Maria',
      casal: false,
    });
  });

  it('marca casal e preenche conjuge quando a pessoa tem cônjuge e o carisma anda em casal', () => {
    const coResponsavel = {
      id: 11,
      descricao: 'Co-Responsável',
      tipo: 'VINCULADO',
      casalAndaJunto: true,
    };

    // Maria é a mulher do casal (id 3); seu marido é o Pedro (id 4).
    // Regra: o marido vira a pessoa principal e a mulher entra em `conjuge`.
    const maria = {
      id: 3,
      externalId: 'uuid-maria',
      pessoaCarismas: [{ carisma: coResponsavel }],
      casamentosComoMarido: [],
      casamentosComoMulher: [
        { marido: { id: 4, externalId: 'uuid-pedro' }, mulher: null },
      ],
    };

    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [{ pessoa: maria }],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    const coRes = result.carismas.find((c) => c.id === 11);
    expect(coRes.pessoas).toHaveLength(1);
    expect(coRes.pessoas[0]).toMatchObject({
      id: 4,
      externalId: 'uuid-pedro',
      nome: 'Pedro',
      casal: true,
    });
    expect(coRes.pessoas[0].conjuge).toEqual({
      id: 3,
      externalId: 'uuid-maria',
      nome: 'Maria',
    });
  });

  it('gera um único item por casal quando marido e mulher possuem o mesmo carisma', () => {
    const catequistas = {
      id: 13,
      descricao: 'Catequistas',
      tipo: 'VINCULADO',
      casalAndaJunto: true,
    };

    const joao = {
      id: 2,
      externalId: 'uuid-joao',
      pessoaCarismas: [{ carisma: catequistas }],
      casamentosComoMarido: [
        { marido: null, mulher: { id: 3, externalId: 'uuid-maria' } },
      ],
      casamentosComoMulher: [],
    };

    const maria = {
      id: 3,
      externalId: 'uuid-maria',
      pessoaCarismas: [{ carisma: catequistas }],
      casamentosComoMarido: [],
      casamentosComoMulher: [
        { marido: { id: 2, externalId: 'uuid-joao' }, mulher: null },
      ],
    };

    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [{ pessoa: joao }, { pessoa: maria }],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    const cat = result.carismas.find((c) => c.id === 13);
    expect(cat.pessoas).toHaveLength(1);
    expect(cat.pessoas[0]).toMatchObject({
      id: 2,
      externalId: 'uuid-joao',
      nome: 'João',
      casal: true,
    });
    expect(cat.pessoas[0].conjuge).toEqual({
      id: 3,
      externalId: 'uuid-maria',
      nome: 'Maria',
    });
  });

  it('não marca casal quando a pessoa tem cônjuge mas o carisma não anda em casal', () => {
    const salmista = {
      id: 12,
      descricao: 'Salmista',
      tipo: 'VINCULADO',
      casalAndaJunto: false,
    };

    const maria = {
      id: 3,
      externalId: 'uuid-maria',
      pessoaCarismas: [{ carisma: salmista }],
      casamentosComoMarido: [],
      casamentosComoMulher: [
        { marido: { id: 4, externalId: 'uuid-pedro' }, mulher: null },
      ],
    };

    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [{ pessoa: maria }],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    const sal = result.carismas.find((c) => c.id === 12);
    expect(sal.pessoas[0].casal).toBe(false);
    expect(sal.pessoas[0].conjuge).toBeUndefined();
  });

  it('ignora vínculos encerrados (dataSaida preenchida) ao agregar carismas', () => {
    const responsavel = {
      id: 1,
      descricao: 'Responsável',
      tipo: 'VINCULADO',
      casalAndaJunto: false,
    };

    const ativo = {
      id: 2,
      externalId: 'uuid-joao',
      pessoaCarismas: [{ carisma: responsavel }],
      casamentosComoMarido: [],
      casamentosComoMulher: [],
    };

    const exMembro = {
      id: 3,
      externalId: 'uuid-maria',
      pessoaCarismas: [{ carisma: responsavel }],
      casamentosComoMarido: [],
      casamentosComoMulher: [],
    };

    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [
        { dataSaida: null, pessoa: ativo },
        { dataSaida: new Date('2025-01-01'), pessoa: exMembro },
      ],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    const res = result.carismas.find((c) => c.id === 1);
    expect(res.pessoas).toHaveLength(1);
    expect(res.pessoas[0]).toMatchObject({
      id: 2,
      externalId: 'uuid-joao',
      nome: 'João',
    });
  });

  it('retorna carismas como array vazio quando só há vínculos encerrados', () => {
    const responsavel = {
      id: 1,
      descricao: 'Responsável',
      tipo: 'VINCULADO',
      casalAndaJunto: false,
    };

    const exMembro = {
      id: 3,
      externalId: 'uuid-maria',
      pessoaCarismas: [{ carisma: responsavel }],
      casamentosComoMarido: [],
      casamentosComoMulher: [],
    };

    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [
        { dataSaida: new Date('2025-01-01'), pessoa: exMembro },
      ],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    expect(result.carismas).toEqual([]);
  });

  it('retorna carismas como array vazio quando a comunidade não possui pessoas com carisma', () => {
    const comunidade = {
      ...baseComunidade,
      comunidadePessoas: [
        {
          pessoa: pessoaResponsavel(5, 'uuid-sem-carisma', {}),
        },
      ],
    };

    const result = serializeComunidadeResponse(comunidade, mapaPessoas);

    expect(result.carismas).toEqual([]);
  });

  it('retorna carismas como array vazio quando não há comunidadePessoas no retorno (ex.: findAll)', () => {
    const result = serializeComunidadeResponse(baseComunidade);

    expect(result.carismas).toEqual([]);
  });
});

describe('serializeComunidadeResponse - equipeQueLevaComunidade', () => {
  const comunidadeBase = {
    id: 1,
    numeroDaComunidade: 1,
    quantidadeMembros: 10,
    observacao: null,
    etapa: null,
    comunidadeEtapas: [],
    paroquia: {
      id: 1,
      descricao: 'Paróquia Teste',
      endereco: null,
      diocese: {
        id: 1,
        descricao: 'Diocese',
        tipoDioceseId: 1,
        tipoDiocese: { id: 1, descricao: 'Arquidiocese' },
        endereco: null,
      },
    },
  };

  it('retorna null quando a comunidade não possui equipe atual', () => {
    const result = serializeComunidadeResponse({
      ...comunidadeBase,
      equipe: null,
    });

    expect(result.equipeQueLevaComunidade).toBeNull();
  });

  it('serializa a equipe atual no mesmo contrato de serializeEquipeResponse', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const updatedAt = new Date('2026-02-01T00:00:00.000Z');
    const pessoa = {
      id: 10,
      externalId: 'uuid-catequista',
      nome: 'Catequista',
    };
    const tipoEquipe = { id: 2, descricao: 'Catequistas' };
    const paroquia = { id: 1, descricao: 'Paróquia Teste' };

    const result = serializeComunidadeResponse({
      ...comunidadeBase,
      equipe: {
        id: 7,
        descricao: 'Paróquia Teste - Com. 1 - Equipe 2',
        numeroEquipeNaComunidade: 2,
        responsavelId: 10,
        tipoEquipeId: tipoEquipe.id,
        tipoEquipe,
        observacao: 'Equipe que leva a comunidade',
        createdAt,
        updatedAt,
        equipePessoas: [{ pessoa }],
        equipeParoquias: [{ paroquia }],
      },
    });

    expect(result.equipeQueLevaComunidade).toEqual({
      id: 7,
      descricao: 'Paróquia Teste - Com. 1 - Equipe 2',
      numeroEquipeNaComunidade: 2,
      responsavelId: 10,
      tipoEquipe,
      pessoas: [pessoa],
      paroquias: [paroquia],
      observacao: 'Equipe que leva a comunidade',
      createdAt,
      updatedAt,
    });
  });

  it('retorna null quando a equipe atual não foi carregada no retorno', () => {
    const result = serializeComunidadeResponse(comunidadeBase);

    expect(result.equipeQueLevaComunidade).toBeNull();
  });
});