import { OmitType, PartialType } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsPositive,
} from 'class-validator';
import { CreateEquipeDto } from './create-equipe.dto.js';

// `paroquias` e `responsavelId` permanecem obrigatórios na edição: o primeiro
// representa o conjunto completo de paróquias atendidas e o segundo regulariza
// também equipes legadas. Os demais campos são opcionais.
export class UpdateEquipeDto extends PartialType(
  OmitType(CreateEquipeDto, ['paroquias', 'responsavelId'] as const),
) {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  paroquias: number[];

  @IsInt()
  @IsPositive()
  responsavelId: number;
}
