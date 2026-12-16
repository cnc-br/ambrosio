import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import { ParteEtapaEnum } from 'neocatecumenal';

export class CreateEtapaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  descricao: string;

  @IsEnum(ParteEtapaEnum)
  parteEtapa: ParteEtapaEnum;
}
