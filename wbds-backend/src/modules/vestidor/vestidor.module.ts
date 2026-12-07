import { Body, Controller, Get, Injectable, Module, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { CurrentSession } from '../../common/decorators/current-session.decorator';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { generateEphemeralToken } from '../../common/utils/crypto.util';
import { EphemeralSession, SessionStatus } from '../../database/entities/ephemeral-session.entity';
import { CreateSessionDto, RotateDisguiseDto } from './vestidor.dto';

export const PRESET_DISGUISES = [
  { alias: 'Vecino del 3B', avatarEmoji: '🕶️', bio: 'Escucha todo desde el balcón' },
  { alias: 'La de contabilidad', avatarEmoji: '🧾', bio: 'Sabe quién debe viáticos' },
  { alias: 'Señora del emoliente', avatarEmoji: '🍵', bio: 'Conoce las movidas de la esquina' },
  { alias: 'Practicante resentido', avatarEmoji: '🧃', bio: 'Trabaja gratis pero todo ve' },
  { alias: 'Delegado del salón', avatarEmoji: '📚', bio: 'Tiene el grupo de WhatsApp real' },
  { alias: 'El que pide yapa', avatarEmoji: '🌶️', bio: 'Siempre quiere más contexto' },
  { alias: 'Chofer de la combi', avatarEmoji: '🚌', bio: 'Escucha chismes desde las 6 am' },
  { alias: 'Alguien de RRHH', avatarEmoji: '📎', bio: 'Firma cartas sin decir nada' },
];

@Injectable()
export class VestidorService {
  constructor(
    @InjectRepository(EphemeralSession)
    private readonly sessionRepo: Repository<EphemeralSession>,
  ) {}

  private pickRandomDisguise() {
    return PRESET_DISGUISES[Math.floor(Math.random() * PRESET_DISGUISES.length)];
  }

  async createSession(dto: CreateSessionDto) {
    const preset = this.pickRandomDisguise();
    const { rawToken, tokenHash } = generateEphemeralToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pinHash = dto.pin ? await bcrypt.hash(dto.pin, 8) : null;

    const session = this.sessionRepo.create({
      tokenHash,
      alias: dto.alias?.trim() || preset.alias,
      avatarEmoji: dto.avatarEmoji?.trim() || preset.avatarEmoji,
      pinHash,
      status: SessionStatus.ACTIVE,
      expiresAt,
    });

    const saved = await this.sessionRepo.save(session);
    return {
      token: rawToken,
      session: {
        id: saved.id,
        alias: saved.alias,
        avatarEmoji: saved.avatarEmoji,
        status: saved.status,
        expiresAt: saved.expiresAt,
        hasPin: Boolean(saved.pinHash),
      },
    };
  }

  async rotateDisguise(session: EphemeralSession, dto: RotateDisguiseDto) {
    const candidates = PRESET_DISGUISES.filter((p) => p.alias !== session.alias);
    const fallback = candidates[Math.floor(Math.random() * candidates.length)] ?? PRESET_DISGUISES[0];

    session.alias = dto.alias?.trim() || fallback.alias;
    session.avatarEmoji = dto.avatarEmoji?.trim() || fallback.avatarEmoji;
    session.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const updated = await this.sessionRepo.save(session);

    return {
      id: updated.id,
      alias: updated.alias,
      avatarEmoji: updated.avatarEmoji,
      status: updated.status,
      expiresAt: updated.expiresAt,
    };
  }

  async panicBurn(session: EphemeralSession) {
    session.status = SessionStatus.BURNED;
    await this.sessionRepo.save(session);
    return {
      burned: true,
      message: 'Disfraz y llave efímera destruidos al instante.',
    };
  }
}

@ApiTags('El Vestidor (Sesión Efímera)')
@Controller('sessions')
export class VestidorController {
  constructor(private readonly vestidorService: VestidorService) {}

  @Get('presets')
  @ApiOperation({ summary: 'Lista disfraces predefinidos de El Vestidor' })
  getPresets() {
    return PRESET_DISGUISES;
  }

  @Post()
  @ApiOperation({ summary: 'Genera una nueva sesión efímera anónima (24h, 0 IP)' })
  create(@Body() dto: CreateSessionDto) {
    return this.vestidorService.createSession(dto);
  }

  @Get('me')
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Devuelve el disfraz activo de la sesión efímera' })
  me(@CurrentSession() session: EphemeralSession) {
    return {
      id: session.id,
      alias: session.alias,
      avatarEmoji: session.avatarEmoji,
      status: session.status,
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      hasPin: Boolean(session.pinHash),
    };
  }

  @Patch('me/disguise')
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Cambia de disfraz y renueva expiración 24h' })
  rotate(@CurrentSession() session: EphemeralSession, @Body() dto: RotateDisguiseDto) {
    return this.vestidorService.rotateDisguise(session, dto);
  }

  @Post('me/panic')
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Botón de Pánico (Módulo 08): quema e invalida la sesión al instante' })
  panic(@CurrentSession() session: EphemeralSession) {
    return this.vestidorService.panicBurn(session);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([EphemeralSession])],
  controllers: [VestidorController],
  providers: [VestidorService, EphemeralSessionGuard],
  exports: [VestidorService, TypeOrmModule, EphemeralSessionGuard],
})
export class VestidorModule {}
