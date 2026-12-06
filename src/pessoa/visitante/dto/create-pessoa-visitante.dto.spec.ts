import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import { CreatePessoaVisitanteDto } from './create-pessoa-visitante.dto.js';
import { UpdatePessoaVisitanteDto } from './update-pessoa-visitante.dto.js';

function dtoBase(): Record<string, unknown> {
  return {
    nome: 'Padre João',
    descricao: 'Diocese de São Paulo',
    tipo: 'PADRE',
  };
}

async function validar(payload: Record<string, unknown>) {
  const dto = new CreatePessoaVisitanteDto();
  Object.assign(dto, payload);
  return validate(dto);
}

function propriedadesComErro(
  errors: Awaited<ReturnType<typeof validate>>,
): string[] {
  return errors.map((error) => error.property).sort();
}

describe('CreatePessoaVisitanteDto', () => {
  it('aceita payload válido', async () => {
    const errors = await validar(dtoBase());

    expect(errors).toEqual([]);
  });

  it('aceita os tipos PADRE e BISPO', async () => {
    for (const tipo of ['PADRE', 'BISPO']) {
      const errors = await validar({ ...dtoBase(), tipo });

      expect(errors).toEqual([]);
    }
  });

  it('rejeita tipo fora do enum', async () => {
    const errors = await validar({ ...dtoBase(), tipo: 'PAPA' });

    expect(propriedadesComErro(errors)).toEqual(['tipo']);
  });

  it.each(['nome', 'descricao', 'tipo'])(
    'rejeita payload sem %s',
    async (campo) => {
      const payload = dtoBase();
      delete payload[campo];

      const errors = await validar(payload);

      expect(propriedadesComErro(errors)).toContain(campo);
    },
  );

  it('rejeita nome acima de 150 caracteres', async () => {
    const errors = await validar({ ...dtoBase(), nome: 'a'.repeat(151) });

    expect(propriedadesComErro(errors)).toEqual(['nome']);
  });

  it('rejeita descrição acima de 255 caracteres', async () => {
    const errors = await validar({
      ...dtoBase(),
      descricao: 'a'.repeat(256),
    });

    expect(propriedadesComErro(errors)).toEqual(['descricao']);
  });

  it('aceita dioceseId e paroquiaId opcionais ou nulos', async () => {
    for (const localizacao of [
      {},
      { dioceseId: 1, paroquiaId: null },
      { dioceseId: null, paroquiaId: 3 },
    ]) {
      const errors = await validar({ ...dtoBase(), ...localizacao });

      expect(errors).toEqual([]);
    }
  });

  it.each(['dioceseId', 'paroquiaId'])(
    'rejeita %s não inteiro',
    async (campo) => {
      const errors = await validar({ ...dtoBase(), [campo]: 'abc' });

      expect(propriedadesComErro(errors)).toEqual([campo]);
    },
  );
});

describe('UpdatePessoaVisitanteDto', () => {
  it('aceita atualização parcial', async () => {
    const dto = new UpdatePessoaVisitanteDto();
    Object.assign(dto, { descricao: 'Paróquia de Campinas' });

    const errors = await validate(dto);

    expect(errors).toEqual([]);
  });

  it('rejeita tipo inválido em atualização', async () => {
    const dto = new UpdatePessoaVisitanteDto();
    Object.assign(dto, { tipo: 'PAPA' });

    const errors = await validate(dto);

    expect(propriedadesComErro(errors)).toEqual(['tipo']);
  });
});
