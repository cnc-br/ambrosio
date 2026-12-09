import { BadRequestException } from '@nestjs/common';

export function normalizarData(
  valor?: string | Date | null,
  campo = 'dataNascimento',
): Date | null {
  if (valor == null) {
    return null;
  }

  const data = valor instanceof Date ? valor : new Date(valor);

  if (Number.isNaN(data.getTime())) {
    throw new BadRequestException(
      `O campo '${campo}' deve ser uma data válida.`,
    );
  }

  return data;
}