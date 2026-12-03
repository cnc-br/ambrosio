import { describe, expect, it } from 'vitest';
import { EstadoCivilEnum } from 'neocatecumenal';
import { ESTADO_CIVIL_MAP } from './enums.js';

describe('ESTADO_CIVIL_MAP', () => {
  it('mapeia os códigos externos S, C e V para os 3 valores do enum', () => {
    expect(ESTADO_CIVIL_MAP.S).toBe(EstadoCivilEnum.SOLTEIRO);
    expect(ESTADO_CIVIL_MAP.C).toBe(EstadoCivilEnum.CASADO);
    expect(ESTADO_CIVIL_MAP.V).toBe(EstadoCivilEnum.VIUVO);
  });

  it('nao possui chaves para códigos sem correspondencia no enum', () => {
    expect('D' in ESTADO_CIVIL_MAP).toBe(false);
    expect('N' in ESTADO_CIVIL_MAP).toBe(false);
  });

  it('serializa como undefined códigos externos sem correspondencia', () => {
    expect(ESTADO_CIVIL_MAP['D']).toBeUndefined();
    expect(ESTADO_CIVIL_MAP['N']).toBeUndefined();
  });
});
