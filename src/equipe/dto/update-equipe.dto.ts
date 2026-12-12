import { OmitType, PartialType } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsPositive,
} from 'class-validator';
import { CreateEquipeDto } from './create-equipe.dto.js';

// `paroquias` permanece obrigatório na edição: o array representa o conjunto
// completo de paróquias atendidas e substitui os vínculos anteriores.
export class UpdateEquipeDto extends PartialType(
  OmitType(CreateEquipeDto, ['paroquias'] as const),
) {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  paroquias: number[];
}
