import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TipoTelefoneEnum, TituloEclesialBispoEnum } from 'neocatecumenal';

export class CreateBispoDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  nome: string;

  @IsOptional()
  @IsEnum(TituloEclesialBispoEnum)
  tituloEclesial?: TituloEclesialBispoEnum;

  @IsOptional()
  @IsDateString()
  dataNascimento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  funcaoNaDiocese?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  numeroTelefone?: string;

  @IsOptional()
  @IsEnum(TipoTelefoneEnum)
  tipoTelefone?: TipoTelefoneEnum;

  @IsOptional()
  @IsEmail()
  @MaxLength(100)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  observacao?: string;

  @IsOptional()
  @IsInt()
  dioceseId?: number | null;
}