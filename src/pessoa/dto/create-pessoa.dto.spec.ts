import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import { CreatePessoaDto } from './create-pessoa.dto.js';

function dtoBase(): Record<string, unknown> {
  return {
    nome: 'Maria Silva',
    nacionalidade: 'brasileira',
    situacaoReligiosa: { id: 1, descricao: 'LEIGO' },
  };
}

async function estadoCivilErrors(estadoCivil: string) {
  const dto = new CreatePessoaDto();
  Object.assign(dto, dtoBase(), { estadoCivil });
  const errors = await validate(dto);
  const estadoCivilError = errors.find(
    (error) => error.property === 'estadoCivil',
  );
  return estadoCivilError?.constraints ?? {};
}

describe('CreatePessoaDto - estadoCivil', () => {
  it('aceita SOLTEIRO, CASADO e VIUVO (valores do EstadoCivilEnum)', async () => {
    for (const valor of ['SOLTEIRO', 'CASADO', 'VIUVO']) {
      const constraints = await estadoCivilErrors(valor);
      expect(constraints).toEqual({});
    }
  });

  it('rejeita DIVORCIADO com erro de enum', async () => {
    const constraints = await estadoCivilErrors('DIVORCIADO');
    expect(Object.keys(constraints).length).toBeGreaterThan(0);
    expect(JSON.stringify(constraints)).toContain('estadoCivil');
  });

  it('rejeita NAO_INFORMADO com erro de enum', async () => {
    const constraints = await estadoCivilErrors('NAO_INFORMADO');
    expect(Object.keys(constraints).length).toBeGreaterThan(0);
  });

  it('rejeita valor qualquer fora do enum (ex.: SEPARADO)', async () => {
    const constraints = await estadoCivilErrors('SEPARADO');
    expect(Object.keys(constraints).length).toBeGreaterThan(0);
    expect(JSON.stringify(constraints)).toContain('estadoCivil');
  });
});
