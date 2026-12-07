import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateReplyDto {
  @ApiProperty({ example: 'Confirmo, hoy firmamos dos cartas en RRHH.' })
  @IsString()
  @MinLength(2)
  @MaxLength(400)
  content!: string;

  @ApiPropertyOptional({ description: 'UUID de la respuesta padre si es respuesta anidada' })
  @IsOptional()
  @IsUUID()
  parentReplyId?: string;
}
