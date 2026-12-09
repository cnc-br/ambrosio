import { PartialType } from '@nestjs/mapped-types';
import { CreateBispoDto } from './create-bispo.dto.js';

export class UpdateBispoDto extends PartialType(CreateBispoDto) {}