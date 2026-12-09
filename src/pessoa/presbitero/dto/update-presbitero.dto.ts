import { PartialType } from '@nestjs/mapped-types';
import { CreatePresbiteroDto } from './create-presbitero.dto.js';

export class UpdatePresbiteroDto extends PartialType(
  CreatePresbiteroDto,
) {}