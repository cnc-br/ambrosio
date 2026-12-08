import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import {
  FuncaoParoquialPresbiteroEnum,
  TipoTelefoneEnum,
} from 'neocatecumenal';
import { CreatePresbiteroDto } from './create-presbitero.dto.js';
import { UpdatePresbiteroDto } from './update-presbitero.dto.js';

function dtoBase(): Record<string, unknown> {
  return {
    nome: 'Padre João',
    nomeConhecido: 'Pe. João',
    funcaoParoquial: FuncaoParoquialPresbiteroEnum.PAROCO,
    dataNascimento: '1980-01-01',
    numeroTelefone: '16999999999',
    tipoTelefone: TipoTelefoneEnum.WHATSAPP,
    email: 'padre.joao@example.com',
    observacao: 'Observação',
    paroquiaId: 1,
  };
}

async function validar(payload: Record<string, unknown>) {
  const dto = new CreatePresbiteroDto();
  Object.assign(dto, payload);
  return validate(dto);
}

function propriedadesComErro(
  errors: Awaited<ReturnType<typeof validate>>,
): string[] {
  return errors.map((error) => error.property).sort();
}

describe('CreatePresbiteroDto', () => {
  it('aceita payload completo válido', async () => {
    const errors = await validar(dtoBase());

    expect(errors).toEqual([]);
  });

  it('aceita somente o nome', async () => {
    const errors = await validar({ nome: 'Padre João' });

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
    ['funcaoParoquial', 'BISPO'],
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
    ['nomeConhecido', 'a'.repeat(101)],
    ['numeroTelefone', '1'.repeat(21)],
    ['observacao', 'a'.repeat(251)],
  ])('rejeita %s acima do limite', async (campo, valor) => {
    const errors = await validar({ ...dtoBase(), [campo]: valor });

    expect(propriedadesComErro(errors)).toEqual([campo]);
  });

  it('aceita paroquiaId opcional ou nulo', async () => {
    for (const paroquiaId of [undefined, null, 3]) {
      const errors = await validar({ nome: 'Padre João', paroquiaId });

      expect(errors).toEqual([]);
    }
  });

  it('rejeita paroquiaId não inteiro', async () => {
    const errors = await validar({ ...dtoBase(), paroquiaId: 'abc' });

    expect(propriedadesComErro(errors)).toEqual(['paroquiaId']);
  });

  it('ignora pessoaId, dioceseId e auditoria no payload', async () => {
    const errors = await validar({
      ...dtoBase(),
      pessoaId: 1,
      dioceseId: 2,
      cadastradoPorId: 'usuario',
      atualizadoPorId: 'usuario',
    });

    expect(errors).toEqual([]);
  });
});

describe('UpdatePresbiteroDto', () => {
  it('aceita atualização parcial', async () => {
    const dto = new UpdatePresbiteroDto();
    Object.assign(dto, { observacao: 'Nova observação' });

    const errors = await validate(dto);

    expect(errors).toEqual([]);
  });

  it('rejeita enum inválido em atualização', async () => {
    const dto = new UpdatePresbiteroDto();
    Object.assign(dto, { funcaoParoquial: 'BISPO' });

    const errors = await validate(dto);

    expect(propriedadesComErro(errors)).toEqual(['funcaoParoquial']);
  });

  it('aceita paroquiaId nulo para limpar o vínculo', async () => {
    const dto = new UpdatePresbiteroDto();
    Object.assign(dto, { paroquiaId: null });

    const errors = await validate(dto);

    expect(errors).toEqual([]);
  });
});