import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import { MotivoMovimentacao, MoverPessoaDto } from './mover-pessoa.dto.js';

async function validar(payload: Record<string, unknown>) {
  const dto = new MoverPessoaDto();
  Object.assign(dto, payload);
  return validate(dto);
}

function propriedadesComErro(
  errors: Awaited<ReturnType<typeof validate>>,
): string[] {
  return errors.map((error) => error.property).sort();
}

describe('MoverPessoaDto', () => {
  it('aceita payload sem motivo (assume TRANSFERENCIA)', async () => {
    const errors = await validar({});

    expect(errors).toEqual([]);
  });

  it('aceita TRANSFERENCIA', async () => {
    const errors = await validar({ motivo: MotivoMovimentacao.TRANSFERENCIA });

    expect(errors).toEqual([]);
  });

  it('aceita CORRECAO_CADASTRO', async () => {
    const errors = await validar({
      motivo: MotivoMovimentacao.CORRECAO_CADASTRO,
    });

    expect(errors).toEqual([]);
  });

  it('rejeita motivo fora do enum', async () => {
    const errors = await validar({ motivo: 'OUTRO_MOTIVO' });

    expect(propriedadesComErro(errors)).toEqual(['motivo']);
  });
});
