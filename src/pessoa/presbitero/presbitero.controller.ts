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
import { PresbiteroService } from './presbitero.service.js';
import { CreatePresbiteroDto } from './dto/create-presbitero.dto.js';
import { UpdatePresbiteroDto } from './dto/update-presbitero.dto.js';

@ApiTags('Presbíteros')
@UseGuards(AuthGuard, RoleGuard)
@Controller('presbitero')
export class PresbiteroController {
  constructor(private readonly presbiteroService: PresbiteroService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Presbítero criado com sucesso.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de criação de presbítero.',
  })
  @ApiBody({
    description: 'Dados para criação de um presbítero',
    examples: {
      presbitero: {
        summary: 'Presbítero',
        value: {
          nome: 'Padre João',
          nomeConhecido: 'Pe. João',
          funcaoParoquial: 'PAROCO',
          paroquiaId: 1,
        },
      },
    },
  })
  create(
    @Body() createPresbiteroDto: CreatePresbiteroDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.presbiteroService.create(createPresbiteroDto, userId);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Busca um presbítero pelo ID.' })
  @ApiBadRequestResponse({ description: 'ID inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de leitura de presbítero.',
  })
  @ApiNotFoundResponse({ description: 'Presbítero não encontrado.' })
  findOne(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
  ) {
    return this.presbiteroService.findOne(id);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Atualiza um presbítero.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de atualização de presbítero.',
  })
  @ApiNotFoundResponse({ description: 'Presbítero não encontrado.' })
  update(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
    @Body() updatePresbiteroDto: UpdatePresbiteroDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.presbiteroService.update(id, updatePresbiteroDto, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Presbítero excluído com sucesso.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de exclusão de presbítero.',
  })
  @ApiNotFoundResponse({ description: 'Presbítero não encontrado.' })
  async remove(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
  ): Promise<void> {
    await this.presbiteroService.remove(id);
  }
}