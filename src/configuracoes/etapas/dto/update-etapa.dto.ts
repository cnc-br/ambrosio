import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { ParteEtapaEnum } from 'neocatecumenal';

export class UpdateEtapaDto {
  // Campo ausente (`undefined`) é permitido para atualização parcial.
  // `null` é inválido: o Prisma rejeita null em campos não anuláveis e a
  // exceção resultante vira 500, então null deve falhar na validação (400).
  @ValidateIf((_obj, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  descricao?: string;

  @IsEnum(ParteEtapaEnum)
  parteEtapa: ParteEtapaEnum;
}
