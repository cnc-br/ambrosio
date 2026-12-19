import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class FindAllEquipesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'paroquiaId deve ser um número inteiro válido' })
  @Min(1, { message: 'paroquiaId deve ser maior que zero' })
  paroquiaId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'tipoEquipeId deve ser um número inteiro válido' })
  @Min(1, { message: 'tipoEquipeId deve ser maior que zero' })
  tipoEquipeId?: number;
}