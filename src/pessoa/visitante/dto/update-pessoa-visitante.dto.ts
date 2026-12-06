import { PartialType } from '@nestjs/mapped-types';
import { CreatePessoaVisitanteDto } from './create-pessoa-visitante.dto.js';

export class UpdatePessoaVisitanteDto extends PartialType(
  CreatePessoaVisitanteDto,
) {}
