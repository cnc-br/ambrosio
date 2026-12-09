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
import { FuncaoParoquialPresbiteroEnum, TipoTelefoneEnum } from 'neocatecumenal';

export class CreatePresbiteroDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  nome: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  nomeConhecido?: string;

  @IsOptional()
  @IsEnum(FuncaoParoquialPresbiteroEnum)
  funcaoParoquial?: FuncaoParoquialPresbiteroEnum;

  @IsOptional()
  @IsDateString()
  dataNascimento?: string;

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
  paroquiaId?: number | null;
}