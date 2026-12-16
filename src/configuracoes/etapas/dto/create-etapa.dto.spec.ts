import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ParteEtapaEnum } from 'neocatecumenal';
import { describe, expect, it } from 'vitest';
import { CreateEtapaDto } from './create-etapa.dto.js';

const validateCreate = async (payload: Record<string, unknown>) => {
  const dto = plainToInstance(CreateEtapaDto, payload);
  const errors = await validate(dto);
  return { dto, errors };
};

describe('CreateEtapaDto', () => {
  it('aceita descricao e parteEtapa válidos', async () => {
    const { dto, errors } = await validateCreate({
      descricao: 'Pré-catecumenato',
      parteEtapa: ParteEtapaEnum.PRE_CATECUMENATO,
    });

    expect(errors).toHaveLength(0);
    expect(dto.descricao).toBe('Pré-catecumenato');
    expect(dto.parteEtapa).toBe(ParteEtapaEnum.PRE_CATECUMENATO);
  });

  it('rejeita descricao ausente', async () => {
    const { errors } = await validateCreate({
      parteEtapa: ParteEtapaEnum.CATECUMENATO,
    });

    expect(errors.map((error) => error.property)).toContain('descricao');
  });

  it('rejeita descricao vazia', async () => {
    const { errors } = await validateCreate({
      descricao: '',
      parteEtapa: ParteEtapaEnum.CATECUMENATO,
    });

    expect(errors.map((error) => error.property)).toContain('descricao');
  });

  it('rejeita descricao acima de 50 caracteres', async () => {
    const { errors } = await validateCreate({
      descricao: 'a'.repeat(51),
      parteEtapa: ParteEtapaEnum.ELEICAO,
    });

    expect(errors.map((error) => error.property)).toContain('descricao');
  });

  it('rejeita parteEtapa ausente', async () => {
    const { errors } = await validateCreate({
      descricao: 'Etapa sem parte',
    });

    expect(errors.map((error) => error.property)).toContain('parteEtapa');
  });

  it('rejeita parteEtapa fora do enum', async () => {
    const { errors } = await validateCreate({
      descricao: 'Etapa inválida',
      parteEtapa: 'POS_CATECUMENATO',
    });

    expect(errors.map((error) => error.property)).toContain('parteEtapa');
  });
});
