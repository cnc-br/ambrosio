import {
  DescricaoEquipeExcedidaError,
  LIMITE_DESCRICAO_EQUIPE,
  montarDescricaoEquipe,
} from './equipe.descricao.js';

describe('montarDescricaoEquipe', () => {
  it('monta a descrição no formato do domínio', () => {
    const descricao = montarDescricaoEquipe({
      paroquia: 'Sé Catedral Nossa Senhora da Conceição',
      numeroDaComunidade: 1,
      numeroEquipeNaComunidade: 1,
      nomeResponsavel: 'Ismael Alves Rodrigues',
    });

    expect(descricao).toBe(
      'Sé Catedral Nossa Senhora da Conceição - Com. 1 - Equipe 1 - (Responsável: Ismael Alves Rodrigues)',
    );
  });

  it('usa o número da equipe e o número da comunidade informados', () => {
    const descricao = montarDescricaoEquipe({
      paroquia: 'Paróquia São José',
      numeroDaComunidade: 4,
      numeroEquipeNaComunidade: 3,
      nomeResponsavel: 'Maria de Souza',
    });

    expect(descricao).toBe(
      'Paróquia São José - Com. 4 - Equipe 3 - (Responsável: Maria de Souza)',
    );
  });

  it('aceita descrição com exatamente 200 caracteres', () => {
    const base = montarDescricaoEquipe({
      paroquia: 'Paróquia',
      numeroDaComunidade: 1,
      numeroEquipeNaComunidade: 1,
      nomeResponsavel: '',
    });
    const nome = 'x'.repeat(LIMITE_DESCRICAO_EQUIPE - base.length);

    const descricao = montarDescricaoEquipe({
      paroquia: 'Paróquia',
      numeroDaComunidade: 1,
      numeroEquipeNaComunidade: 1,
      nomeResponsavel: nome,
    });

    expect(descricao).toHaveLength(LIMITE_DESCRICAO_EQUIPE);
  });

  it('rejeita descrição acima de 200 caracteres', () => {
    expect(() =>
      montarDescricaoEquipe({
        paroquia: 'Paróquia',
        numeroDaComunidade: 1,
        numeroEquipeNaComunidade: 1,
        nomeResponsavel: 'x'.repeat(LIMITE_DESCRICAO_EQUIPE),
      }),
    ).toThrow(DescricaoEquipeExcedidaError);
  });
});
