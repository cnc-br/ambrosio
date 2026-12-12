import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { CarismaService } from './carisma.service.js';
import { CreateCarismaDto } from './dto/create-carisma.dto.js';
import { UpdateCarismaDto } from './dto/update-carisma.dto.js';
import {
  ApiTags,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { CreateCarismaDaPessoaDto } from './dto/create-carisma-da-pessoa.dto.js';
import { AuthGuard } from 'src/auth/auth.guard.js';
import { RoleGuard } from 'src/auth/role/role.guard.js';
import { CurrentUser } from 'src/auth/current-user.decorator.js';

@ApiTags('Carisma')
@UseGuards(AuthGuard, RoleGuard)
@Controller('carismas')
export class CarismaController {
  constructor(private readonly carismaService: CarismaService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Carisma criado com sucesso.' })
  create(
    @Body() createCarismaDto: CreateCarismaDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.carismaService.create(createCarismaDto, userId);
  }

  @Post('pessoa/:pessoaId')
  @ApiCreatedResponse({
    description: 'Carismas adicionados à pessoa com sucesso.',
  })
  @ApiForbiddenResponse({
    description: 'Pessoa fora das paróquias do usuário ou sem permissão.',
  })
  @ApiNotFoundResponse({
    description: 'Pessoa não encontrada.',
  })
  addCarismaToPessoa(
    @Param('pessoaId') pessoaId: string,
    @Body() createCarismaDto: CreateCarismaDaPessoaDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.carismaService.addCarismaToPessoa(
      +pessoaId,
      createCarismaDto,
      userId,
    );
  }

  @Get('equipe')
  @ApiOkResponse({
    description:
      'Retorna as pessoas que possuem carismas para formar uma equipe especializada em algum serviço (pós crisma, catequistas, família em missão, etc.), respeitando o escopo do perfil: SECRETARIA_PAROQUIA enxerga pessoas das suas paróquias, SECRETARIA_CNC enxerga pessoas das suas regiões e ADMIN enxerga todas; pessoas sem vínculo ativo são incluídas.',
  })
  findPessoasComCarismas() {
    return this.carismaService.findAllPessoaComCarismaParaEquipe();
  }

  @Get()
  findAll() {
    return this.carismaService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.carismaService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateCarismaDto: UpdateCarismaDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.carismaService.update(+id, updateCarismaDto, userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.carismaService.remove(+id);
  }
}
