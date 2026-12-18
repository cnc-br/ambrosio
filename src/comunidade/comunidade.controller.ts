import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseIntPipe,
  HttpStatus,
} from '@nestjs/common';
import { CreateComunidadeDto } from './dto/create-comunidade.dto.js';
import { UpdateComunidadeDto } from './dto/update-comunidade.dto.js';
import { AuthGuard } from 'src/auth/auth.guard.js';
import { RoleGuard } from 'src/auth/role/role.guard.js';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotAcceptableResponse,
  ApiQuery,
  ApiTags,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { ComunidadeService } from './comunidade.service.js';
import { CurrentUser } from 'src/auth/current-user.decorator.js';
import {
  MotivoMovimentacao,
  MoverPessoaDto,
} from './dto/mover-pessoa.dto.js';

@ApiTags('Comunidade')
@UseGuards(AuthGuard, RoleGuard)
@Controller('comunidade')
export class ComunidadeController {
  constructor(private readonly comunidadeService: ComunidadeService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Comunidade criada com sucesso.' })
  create(
    @Body() createComunidadeDto: CreateComunidadeDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.comunidadeService.create(createComunidadeDto, userId);
  }

  @Post(':id/pessoa/:pessoaId')
  @ApiCreatedResponse({
    description: 'Pessoa adicionada à comunidade com sucesso.',
  })
  @ApiNotAcceptableResponse({
    description: 'Pessoa já pertence à comunidade.',
  })
  adicionarPessoa(
    @Param('id') id: string,
    @Param('pessoaId') pessoaId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.comunidadeService.adicionarPessoa(+id, +pessoaId, userId);
  }

  @Delete(':id/pessoa/:pessoaId')
  @ApiNoContentResponse({
    description: 'Pessoa removida da comunidade com sucesso.',
  })
  @ApiNotAcceptableResponse({
    description: 'Pessoa não pertence à comunidade.',
  })
  removerPessoa(@Param('id') id: string, @Param('pessoaId') pessoaId: string) {
    return this.comunidadeService.removerPessoa(+id, +pessoaId);
  }

  @Patch(':idDestino/pessoa/:pessoaId')
  @ApiOkResponse({
    description: 'Pessoa movida para a comunidade de destino com sucesso.',
  })
  @ApiBadRequestResponse({ description: 'Motivo da movimentação inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão ou recurso fora do escopo.',
  })
  @ApiNotFoundResponse({
    description: 'Comunidade de destino ou pessoa não encontrada.',
  })
  @ApiNotAcceptableResponse({
    description: 'idDestino ou pessoaId não é um inteiro válido.',
  })
  moverPessoa(
    @Param(
      'idDestino',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    idDestino: number,
    @Param(
      'pessoaId',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    pessoaId: number,
    @Body() moverPessoaDto: MoverPessoaDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.comunidadeService.moverPessoa(
      idDestino,
      pessoaId,
      moverPessoaDto?.motivo ?? MotivoMovimentacao.TRANSFERENCIA,
      userId,
    );
  }

  @Get()
  @ApiQuery({
    name: 'paroquiaId',
    required: false,
    description: 'ID da paróquia para filtrar as comunidades',
    type: Number,
  })
  @ApiQuery({
    name: 'numeroDaComunidade',
    required: false,
    description: 'Número da comunidade para filtrar as comunidades',
    type: Number,
  })
  findAll(
    @Query(
      'paroquiaId',
      new ParseIntPipe({
        optional: true,
        errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE,
      }),
    )
    paroquiaId?: number,
    @Query(
      'numeroDaComunidade',
      new ParseIntPipe({
        optional: true,
        errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE,
      }),
    )
    numeroDaComunidade?: number,
  ) {
    return this.comunidadeService.findAll(paroquiaId, numeroDaComunidade);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.comunidadeService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateComunidadeDto: UpdateComunidadeDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.comunidadeService.update(+id, updateComunidadeDto, userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.comunidadeService.remove(+id);
  }
}
