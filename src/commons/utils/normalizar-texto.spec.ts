import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { normalizarOpcional, normalizarTexto } from './normalizar-texto.js';

describe('normalizarTexto', () => {
  it('remove espaços das extremidades', () => {
    expect(normalizarTexto('  Dom Pedro  ', 'nome')).toBe('Dom Pedro');
  });

  it.each(['', '   ', undefined, null])(
    'rejeita valor vazio (%s)',
    (valor) => {
      expect(() => normalizarTexto(valor, 'nome')).toThrow(
        new BadRequestException("O campo 'nome' não pode ser vazio."),
      );
    },
  );
});

describe('normalizarOpcional', () => {
  it('remove espaços das extremidades', () => {
    expect(normalizarOpcional('  Observação  ')).toBe('Observação');
  });

  it.each([undefined, null, '', '   '])(
    'retorna null para valor vazio (%s)',
    (valor) => {
      expect(normalizarOpcional(valor)).toBeNull();
    },
  );
});