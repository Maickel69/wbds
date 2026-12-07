import { BadRequestException, Body, Controller, Injectable, Module, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsString, MaxLength } from 'class-validator';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { EphemeralSession } from '../../database/entities/ephemeral-session.entity';

export class UploadAmpayDto {
  @ApiProperty({ description: 'Imagen sanitizada en Base64 Data URL (JPEG, PNG o WEBP)' })
  @IsString()
  @MaxLength(4_000_000)
  dataUrl!: string;
}

const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024;

@Injectable()
export class UploadsService {
  getUploadsDir() {
    return path.join(process.cwd(), 'uploads');
  }

  saveAmpayImage(dataUrl: string): { mediaUrl: string } {
    const match = DATA_URL_RE.exec(dataUrl.trim());
    if (!match) {
      throw new BadRequestException('Formato de imagen no válido. Usa JPEG, PNG o WEBP en Data URL.');
    }

    const rawExt = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException('La captura excede el máximo permitido de 2.5 MB.');
    }

    const dir = this.getUploadsDir();
    fs.mkdirSync(dir, { recursive: true });

    const filename = `ampay-${randomUUID()}.${rawExt}`;
    fs.writeFileSync(path.join(dir, filename), buffer);

    return { mediaUrl: `/uploads/${filename}` };
  }
}

@ApiTags('Uploads (Modo Ampay Seguro M04)')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('ampay')
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Guarda captura pixelada (EXIF eliminado en Canvas) y devuelve URL corta' })
  uploadAmpay(@Body() dto: UploadAmpayDto) {
    return this.uploadsService.saveAmpayImage(dto.dataUrl);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([EphemeralSession])],
  controllers: [UploadsController],
  providers: [UploadsService, EphemeralSessionGuard],
})
export class UploadsModule {}
