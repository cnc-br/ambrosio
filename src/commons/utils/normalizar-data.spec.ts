import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { normalizarData } from './normalizar-data.js';

describe('normalizarData', () => {
  it.each([undefined, null])('retorna null para %s', (valor) => {
    expect(normalizarData(valor)).toBeNull();
  });

  it('converte uma string ISO em Date', () => {
    expect(normalizarData('1960-01-01')).toEqual(
      new Date('1960-01-01T00:00:00.000Z'),
    );
  });

  it('mantém um Date válido', () => {
    const data = new Date('1980-05-10T00:00:00.000Z');

    expect(normalizarData(data)).toBe(data);
  });

  it('rejeita data inválida com a mensagem padrão', () => {
    expect(() => normalizarData('data-invalida')).toThrow(
      new BadRequestException(
        "O campo 'dataNascimento' deve ser uma data válida.",
      ),
    );
  });

  it('rejeita data inválida com campo customizado', () => {
    expect(() => normalizarData('data-invalida', 'dataPosse')).toThrow(
      new BadRequestException(
        "O campo 'dataPosse' deve ser uma data válida.",
      ),
    );
  });

  it('rejeita instância de Date inválida', () => {
    expect(() => normalizarData(new Date('data-invalida'))).toThrow(
      BadRequestException,
    );
  });
});