import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Intenção da movimentação de uma pessoa entre comunidades.
 *
 * - `TRANSFERENCIA`: mudança real de comunidade; o vínculo de origem é
 *   encerrado com `dataSaida`, preservando o histórico.
 * - `CORRECAO_CADASTRO`: a pessoa foi cadastrada na comunidade errada; o
 *   vínculo de origem é removido, sem gerar histórico.
 */
export enum MotivoMovimentacao {
  TRANSFERENCIA = 'TRANSFERENCIA',
  CORRECAO_CADASTRO = 'CORRECAO_CADASTRO',
}

export class MoverPessoaDto {
  @ApiPropertyOptional({
    enum: MotivoMovimentacao,
    default: MotivoMovimentacao.TRANSFERENCIA,
    description:
      'Motivo da movimentação. Ausente assume TRANSFERENCIA (preserva o ' +
      'histórico da origem).',
  })
  @IsOptional()
  @IsEnum(MotivoMovimentacao)
  motivo?: MotivoMovimentacao;
}
