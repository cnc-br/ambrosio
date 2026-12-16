import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotAcceptableResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRoleEnum } from 'neocatecumenal';
import { AuthGuard } from 'src/auth/auth.guard.js';
import { RequiredRoles } from 'src/auth/required-roles.decorator.js';
import { RoleGuard } from 'src/auth/role/role.guard.js';
import { CurrentUser } from 'src/auth/current-user.decorator.js';
import { EtapasService } from './etapas.service.js';
import { CreateEtapaDto } from './dto/create-etapa.dto.js';
import { UpdateEtapaDto } from './dto/update-etapa.dto.js';

@ApiTags('Etapas do Caminho Neocatecumenal')
@Controller('etapas')
export class EtapasController {
  constructor(private readonly etapasService: EtapasService) {}

  @Post()
  @UseGuards(AuthGuard, RoleGuard)
  @RequiredRoles(UserRoleEnum.ADMIN)
  @ApiOperation({
    summary: 'Cadastra uma etapa',
    description:
      'Cria uma etapa com descrição e parte da etapa. Restrito ao papel ADMIN.',
  })
  @ApiCreatedResponse({ description: 'Etapa criada com sucesso.' })
  @ApiBadRequestResponse({
    description:
      'Payload inválido: descricao obrigatória (até 50 caracteres) e parteEtapa deve ser um valor do enum ParteEtapaEnum.',
  })
  @ApiUnauthorizedResponse({ description: 'Token ausente ou inválido.' })
  @ApiForbiddenResponse({ description: 'Usuário sem o papel ADMIN.' })
  create(
    @Body() createEtapaDto: CreateEtapaDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.etapasService.create(createEtapaDto, userId);
  }

  @Get()
  @ApiOperation({
    summary: 'Lista as etapas',
    description: 'Público, sem autenticação. Retorna todas as etapas cadastradas.',
  })
  @ApiOkResponse({ description: 'Lista de etapas retornada no envelope padrão.' })
  findAll() {
    return this.etapasService.findAll();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Busca uma etapa pelo ID',
    description: 'Público, sem autenticação. Retorna a etapa com o id informado.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'ID da etapa.' })
  @ApiOkResponse({ description: 'Etapa encontrada.' })
  @ApiNotAcceptableResponse({ description: 'ID não numérico.' })
  @ApiNotFoundResponse({ description: 'Etapa não encontrada.' })
  findOne(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
  ) {
    return this.etapasService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RoleGuard)
  @RequiredRoles(UserRoleEnum.ADMIN)
  @ApiOperation({
    summary: 'Atualiza uma etapa',
    description:
      'Atualiza a parte da etapa (obrigatória) e/ou a descrição de uma etapa existente. ' +
      'Restrito ao papel ADMIN.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'ID da etapa.' })
  @ApiOkResponse({ description: 'Etapa atualizada com sucesso.' })
  @ApiBadRequestResponse({
    description:
      'Payload inválido: parteEtapa obrigatória e descricao, quando informada, não aceita null nem vazio (até 50 caracteres).',
  })
  @ApiNotAcceptableResponse({ description: 'ID não numérico.' })
  @ApiNotFoundResponse({ description: 'Etapa não encontrada.' })
  @ApiUnauthorizedResponse({ description: 'Token ausente ou inválido.' })
  @ApiForbiddenResponse({ description: 'Usuário sem o papel ADMIN.' })
  update(
    @Param(
      'id',
      new ParseIntPipe({ errorHttpStatusCode: HttpStatus.NOT_ACCEPTABLE }),
    )
    id: number,
    @Body() updateEtapaDto: UpdateEtapaDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.etapasService.update(id, updateEtapaDto, userId);
  }
}
