import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthGuard } from 'src/auth/auth.guard.js';
import { CurrentUser } from 'src/auth/current-user.decorator.js';
import { RoleGuard } from 'src/auth/role/role.guard.js';
import { CreatePessoaVisitanteDto } from './dto/create-pessoa-visitante.dto.js';
import { UpdatePessoaVisitanteDto } from './dto/update-pessoa-visitante.dto.js';
import { PessoaVisitanteService } from './pessoa-visitante.service.js';

@ApiTags('Pessoas Visitantes')
@UseGuards(AuthGuard, RoleGuard)
@Controller('pessoa-visitante')
export class PessoaVisitanteController {
  constructor(
    private readonly pessoaVisitanteService: PessoaVisitanteService,
  ) {}

  @Post()
  @ApiCreatedResponse({ description: 'Pessoa visitante criada com sucesso.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de criação de pessoa visitante.',
  })
  @ApiBody({
    description: 'Dados para criação de uma pessoa visitante',
    examples: {
      padre: {
        summary: 'Padre',
        value: {
          nome: 'Padre João',
          descricao: 'Diocese de São Paulo',
          tipo: 'PADRE',
        },
      },
      bispo: {
        summary: 'Bispo',
        value: {
          nome: 'Dom Pedro',
          descricao: 'Diocese de Campinas',
          tipo: 'BISPO',
        },
      },
    },
  })
  create(
    @Body() createPessoaVisitanteDto: CreatePessoaVisitanteDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.pessoaVisitanteService.create(
      createPessoaVisitanteDto,
      userId,
    );
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Busca uma pessoa visitante pelo ID.' })
  @ApiBadRequestResponse({ description: 'ID inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de leitura de pessoa visitante.',
  })
  @ApiNotFoundResponse({ description: 'Pessoa visitante não encontrada.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.pessoaVisitanteService.findOne(id);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Atualiza uma pessoa visitante.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de atualização de pessoa visitante.',
  })
  @ApiNotFoundResponse({ description: 'Pessoa visitante não encontrada.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updatePessoaVisitanteDto: UpdatePessoaVisitanteDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.pessoaVisitanteService.update(
      id,
      updatePessoaVisitanteDto,
      userId,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Pessoa visitante excluída logicamente com sucesso.',
  })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de exclusão de pessoa visitante.',
  })
  @ApiNotFoundResponse({ description: 'Pessoa visitante não encontrada.' })
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    await this.pessoaVisitanteService.remove(id, userId);
  }
}
