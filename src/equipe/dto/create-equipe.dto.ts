import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

class PessoasDaEquipeDto {
  @IsInt()
  @IsPositive()
  id: number;
}

export class CreateEquipeDto {
  @IsInt()
  @IsPositive()
  responsavelId: number;

  @IsOptional()
  @IsInt()
  @IsPositive()
  numeroEquipeNaComunidade?: number;

  @IsInt()
  @IsPositive()
  tipoEquipeId: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  observacao?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  paroquias: number[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PessoasDaEquipeDto)
  pessoas: PessoasDaEquipeDto[];
}
