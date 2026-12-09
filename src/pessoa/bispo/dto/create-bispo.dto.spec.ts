import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import {
  TipoTelefoneEnum,
  TituloEclesialBispoEnum,
} from 'neocatecumenal';
import { CreateBispoDto } from './create-bispo.dto.js';
import { UpdateBispoDto } from './update-bispo.dto.js';

function dtoBase(): Record<string, unknown> {
  return {
    nome: 'Dom Pedro',
    tituloEclesial: TituloEclesialBispoEnum.BISPO,
    dataNascimento: '1960-01-01',
    funcaoNaDiocese: 'Bispo diocesano',
    numeroTelefone: '16999999999',
    tipoTelefone: TipoTelefoneEnum.WHATSAPP,
    email: 'dom.pedro@example.com',
    observacao: 'Observação',
    dioceseId: 1,
  };
}

async function validar(payload: Record<string, unknown>) {
  const dto = new CreateBispoDto();
  Object.assign(dto, payload);
  return validate(dto);
}

function propriedadesComErro(
  errors: Awaited<ReturnType<typeof validate>>,
): string[] {
  return errors.map((error) => error.property).sort();
}

describe('CreateBispoDto', () => {
  it('aceita payload completo válido', async () => {
    const errors = await validar(dtoBase());

    expect(errors).toEqual([]);
  });

  it('aceita somente o nome', async () => {
    const errors = await validar({ nome: 'Dom Pedro' });

    expect(errors).toEqual([]);
  });

  it('rejeita payload sem nome', async () => {
    const payload = dtoBase();
    delete payload.nome;

    const errors = await validar(payload);

    expect(propriedadesComErro(errors)).toEqual(['nome']);
  });

  it('rejeita nome vazio', async () => {
    const errors = await validar({ ...dtoBase(), nome: '' });

    expect(propriedadesComErro(errors)).toEqual(['nome']);
  });

  it.each([
    ['tituloEclesial', 'PAPA'],
    ['tipoTelefone', 'FAX'],
  ])('rejeita %s fora do enum', async (campo, valor) => {
    const errors = await validar({ ...dtoBase(), [campo]: valor });

    expect(propriedadesComErro(errors)).toEqual([campo]);
  });

  it('rejeita data de nascimento inválida', async () => {
    const errors = await validar({
      ...dtoBase(),
      dataNascimento: 'data-invalida',
    });

    expect(propriedadesComErro(errors)).toEqual(['dataNascimento']);
  });

  it('rejeita e-mail inválido', async () => {
    const errors = await validar({ ...dtoBase(), email: 'invalido' });

    expect(propriedadesComErro(errors)).toEqual(['email']);
  });

  it.each([
    ['nome', 'a'.repeat(101)],
    ['funcaoNaDiocese', 'a'.repeat(101)],
    ['numeroTelefone', '1'.repeat(21)],
    ['observacao', 'a'.repeat(251)],
  ])('rejeita %s acima do limite', async (campo, valor) => {
    const errors = await validar({ ...dtoBase(), [campo]: valor });

    expect(propriedadesComErro(errors)).toEqual([campo]);
  });

  it('aceita dioceseId opcional ou nulo', async () => {
    for (const dioceseId of [undefined, null, 3]) {
      const errors = await validar({ nome: 'Dom Pedro', dioceseId });

      expect(errors).toEqual([]);
    }
  });

  it('rejeita dioceseId não inteiro', async () => {
    const errors = await validar({ ...dtoBase(), dioceseId: 'abc' });

    expect(propriedadesComErro(errors)).toEqual(['dioceseId']);
  });

  it('ignora pessoaId, paroquiaId e auditoria no payload', async () => {
    const errors = await validar({
      ...dtoBase(),
      pessoaId: 1,
      paroquiaId: 2,
      cadastradoPorId: 'usuario',
      atualizadoPorId: 'usuario',
    });

    expect(errors).toEqual([]);
  });
});

describe('UpdateBispoDto', () => {
  it('aceita atualização parcial', async () => {
    const dto = new UpdateBispoDto();
    Object.assign(dto, { observacao: 'Nova observação' });

    const errors = await validate(dto);

    expect(errors).toEqual([]);
  });

  it('rejeita enum inválido em atualização', async () => {
    const dto = new UpdateBispoDto();
    Object.assign(dto, { tituloEclesial: 'PAPA' });

    const errors = await validate(dto);

    expect(propriedadesComErro(errors)).toEqual(['tituloEclesial']);
  });

  it('aceita dioceseId nulo para limpar o vínculo', async () => {
    const dto = new UpdateBispoDto();
    Object.assign(dto, { dioceseId: null });

    const errors = await validate(dto);

    expect(errors).toEqual([]);
  });
});