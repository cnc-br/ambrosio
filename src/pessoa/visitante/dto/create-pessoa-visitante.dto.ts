import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { tipoPessoaVisitante } from 'src/prisma/generated-client.js';

export class CreatePessoaVisitanteDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(150)
  nome: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  descricao: string;

  @IsEnum(tipoPessoaVisitante)
  tipo: tipoPessoaVisitante;

  @IsOptional()
  @IsInt()
  dioceseId?: number | null;

  @IsOptional()
  @IsInt()
  paroquiaId?: number | null;
}
