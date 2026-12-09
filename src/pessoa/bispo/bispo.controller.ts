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
import { BispoService } from './bispo.service.js';
import { CreateBispoDto } from './dto/create-bispo.dto.js';
import { UpdateBispoDto } from './dto/update-bispo.dto.js';

@ApiTags('Bispos')
@UseGuards(AuthGuard, RoleGuard)
@Controller('bispo')
export class BispoController {
  constructor(private readonly bispoService: BispoService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Bispo criado com sucesso.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de criação de bispo.',
  })
  @ApiBody({
    description: 'Dados para criação de um bispo',
    examples: {
      bispo: {
        summary: 'Bispo',
        value: {
          nome: 'Dom Pedro',
          tituloEclesial: 'BISPO',
          funcaoNaDiocese: 'Bispo diocesano',
          dioceseId: 1,
        },
      },
    },
  })
  create(
    @Body() createBispoDto: CreateBispoDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.bispoService.create(createBispoDto, userId);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Busca um bispo pelo ID.' })
  @ApiBadRequestResponse({ description: 'ID inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de leitura de bispo.',
  })
  @ApiNotFoundResponse({ description: 'Bispo não encontrado.' })
  findOne(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
  ) {
    return this.bispoService.findOne(id);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Atualiza um bispo.' })
  @ApiBadRequestResponse({ description: 'Payload inválido.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de atualização de bispo.',
  })
  @ApiNotFoundResponse({ description: 'Bispo não encontrado.' })
  update(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
    @Body() updateBispoDto: UpdateBispoDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.bispoService.update(id, updateBispoDto, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Bispo excluído com sucesso.' })
  @ApiForbiddenResponse({
    description: 'Usuário sem permissão de exclusão de bispo.',
  })
  @ApiNotFoundResponse({ description: 'Bispo não encontrado.' })
  async remove(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
  ): Promise<void> {
    await this.bispoService.remove(id);
  }
}