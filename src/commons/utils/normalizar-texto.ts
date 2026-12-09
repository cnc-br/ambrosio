import { BadRequestException } from '@nestjs/common';

export function normalizarTexto(
  valor: string | null | undefined,
  campo: string,
): string {
  const normalizado = valor?.trim() ?? '';

  if (normalizado.length === 0) {
    throw new BadRequestException(`O campo '${campo}' não pode ser vazio.`);
  }

  return normalizado;
}

export function normalizarOpcional(
  valor?: string | null,
): string | null {
  if (valor == null) {
    return null;
  }

  const normalizado = valor.trim();

  return normalizado.length > 0 ? normalizado : null;
}