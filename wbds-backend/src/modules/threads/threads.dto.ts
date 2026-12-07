import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateThreadDto {
  @ApiProperty({ example: 'chamba' })
  @IsString()
  channelSlug!: string;

  @ApiProperty({ example: 'En la oficina alguien usó la tarjeta de caja chica para ir a Máncora...' })
  @IsString()
  @MinLength(8)
  @MaxLength(600)
  content!: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  pancaLevel!: number;

  @ApiPropertyOptional({ description: 'Data URL o ruta de captura pixelada (Módulo 04)' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  mediaUrl?: string;
}

export class ListThreadsQueryDto {
  @ApiPropertyOptional({ example: 'chamba' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ enum: ['recent', 'hot', 'real'] })
  @IsOptional()
  @IsIn(['recent', 'hot', 'real'])
  sort?: 'recent' | 'hot' | 'real';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  pancaLevel?: number;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
