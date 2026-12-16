import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ParteEtapaEnum } from 'neocatecumenal';
import { describe, expect, it } from 'vitest';
import { UpdateEtapaDto } from './update-etapa.dto.js';

const validateUpdate = async (payload: Record<string, unknown>) => {
  const dto = plainToInstance(UpdateEtapaDto, payload);
  const errors = await validate(dto);
  return { dto, errors };
};

describe('UpdateEtapaDto', () => {
  it('aceita parteEtapa e descricao válidos', async () => {
    const { dto, errors } = await validateUpdate({
      descricao: 'Catecumenato',
      parteEtapa: ParteEtapaEnum.CATECUMENATO,
    });

    expect(errors).toHaveLength(0);
    expect(dto.descricao).toBe('Catecumenato');
    expect(dto.parteEtapa).toBe(ParteEtapaEnum.CATECUMENATO);
  });

  it('aceita apenas parteEtapa, sem descricao', async () => {
    const { dto, errors } = await validateUpdate({
      parteEtapa: ParteEtapaEnum.ELEICAO,
    });

    expect(errors).toHaveLength(0);
    expect(dto.parteEtapa).toBe(ParteEtapaEnum.ELEICAO);
    expect(dto.descricao).toBeUndefined();
  });

  it('rejeita parteEtapa ausente', async () => {
    const { errors } = await validateUpdate({
      descricao: 'Catecumenato',
    });

    expect(errors.map((error) => error.property)).toContain('parteEtapa');
  });

  it('rejeita parteEtapa fora do enum', async () => {
    const { errors } = await validateUpdate({
      parteEtapa: 'POS_CATECUMENATO',
    });

    expect(errors.map((error) => error.property)).toContain('parteEtapa');
  });

  it('rejeita descricao vazia quando informada', async () => {
    const { errors } = await validateUpdate({
      descricao: '',
      parteEtapa: ParteEtapaEnum.ELEICAO,
    });

    expect(errors.map((error) => error.property)).toContain('descricao');
  });

  it('rejeita descricao null', async () => {
    const { errors } = await validateUpdate({
      descricao: null,
      parteEtapa: ParteEtapaEnum.ELEICAO,
    });

    expect(errors.map((error) => error.property)).toContain('descricao');
  });

  it('rejeita descricao acima de 50 caracteres', async () => {
    const { errors } = await validateUpdate({
      descricao: 'a'.repeat(51),
      parteEtapa: ParteEtapaEnum.ELEICAO,
    });

    expect(errors.map((error) => error.property)).toContain('descricao');
  });
});
