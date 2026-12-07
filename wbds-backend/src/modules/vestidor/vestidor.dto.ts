import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSessionDto {
  @ApiPropertyOptional({ example: 'Vecino del 3B' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  alias?: string;

  @ApiPropertyOptional({ example: '🕶️' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  avatarEmoji?: string;

  @ApiPropertyOptional({ example: '1234', description: 'PIN opcional para proteger tu baúl' })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(16)
  pin?: string;
}

export class RotateDisguiseDto {
  @ApiPropertyOptional({ example: 'La de contabilidad' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  alias?: string;

  @ApiPropertyOptional({ example: '🧾' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  avatarEmoji?: string;
}
