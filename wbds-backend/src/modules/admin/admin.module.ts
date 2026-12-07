import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { AdminJwtPayload, CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../../common/guards/admin-jwt.guard';
import { AdminUser } from '../../database/entities/admin-user.entity';
import { DoxxAction, DoxxRule } from '../../database/entities/doxx-rule.entity';
import { EphemeralSession, SessionStatus } from '../../database/entities/ephemeral-session.entity';
import { ModerationLog } from '../../database/entities/moderation-log.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';

export class AdminLoginDto {
  @ApiProperty({ example: 'admin' })
  @IsString()
  username!: string;

  @ApiProperty({ example: 'AdminWbds2026!' })
  @IsString()
  password!: string;
}

export class ModerateThreadDto {
  @ApiProperty({ enum: ['APPROVE_CENSORED', 'PURGE'] })
  @IsEnum(['APPROVE_CENSORED', 'PURGE'])
  decision!: 'APPROVE_CENSORED' | 'PURGE';

  @ApiPropertyOptional({ description: 'Texto editado/censurado si se aprueba' })
  @IsOptional()
  @IsString()
  @MaxLength(600)
  sanitizedContent?: string;
}

export class CreateRuleDto {
  @ApiProperty({ example: 'Tarjeta Bancaria (16 dígitos)' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: '\\b(?:\\d{4}[- ]?){3}\\d{4}\\b' })
  @IsString()
  @MaxLength(255)
  pattern!: string;

  @ApiProperty({ enum: DoxxAction })
  @IsEnum(DoxxAction)
  action!: DoxxAction;
}

export class ToggleRuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: DoxxAction })
  @IsOptional()
  @IsEnum(DoxxAction)
  action?: DoxxAction;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(AdminUser) private readonly adminRepo: Repository<AdminUser>,
    @InjectRepository(Thread) private readonly threadRepo: Repository<Thread>,
    @InjectRepository(EphemeralSession) private readonly sessionRepo: Repository<EphemeralSession>,
    @InjectRepository(DoxxRule) private readonly ruleRepo: Repository<DoxxRule>,
    @InjectRepository(ModerationLog) private readonly logRepo: Repository<ModerationLog>,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: AdminLoginDto) {
    const user = await this.adminRepo.findOne({ where: { username: dto.username } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Credenciales de administrador inválidas.');
    }

    const payload: AdminJwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      admin: { id: user.id, username: user.username, role: user.role },
    };
  }

  async getKpis() {
    const [activeThreads, quarantineThreads, activeSessions, rules] = await Promise.all([
      this.threadRepo.count({ where: { status: ThreadStatus.ACTIVE } }),
      this.threadRepo.count({ where: { status: ThreadStatus.QUARANTINE } }),
      this.sessionRepo.count({ where: { status: SessionStatus.ACTIVE } }),
      this.ruleRepo.find(),
    ]);

    const regexHits = rules.reduce((acc, r) => acc + r.hitsCount, 0);

    return {
      activeThreads,
      quarantineThreads,
      activeSessions,
      regexHits,
      activeRulesCount: rules.filter((r) => r.isActive).length,
    };
  }

  async getQueue() {
    const rows = await this.threadRepo.find({
      where: { status: ThreadStatus.QUARANTINE },
      relations: ['channel', 'session'],
      order: { createdAt: 'DESC' },
    });

    return rows.map((t) => ({
      id: t.id,
      alias: t.session?.alias ?? 'Anónimo',
      channel: t.channel?.name ?? 'General',
      originalContent: t.content,
      sanitizedContent: t.sanitizedContent,
      reportCount: t.reportCount,
      createdAt: t.createdAt,
    }));
  }

  async moderateThread(threadId: string, admin: AdminJwtPayload, dto: ModerateThreadDto) {
    const thread = await this.threadRepo.findOne({ where: { id: threadId } });
    if (!thread) {
      throw new NotFoundException('Hilo no encontrado.');
    }

    if (dto.decision === 'PURGE') {
      thread.status = ThreadStatus.REMOVED;
    } else {
      thread.status = ThreadStatus.ACTIVE;
      if (dto.sanitizedContent?.trim()) {
        thread.sanitizedContent = dto.sanitizedContent.trim();
      }
    }
    await this.threadRepo.save(thread);

    await this.logRepo.save(
      this.logRepo.create({
        threadId: thread.id,
        adminId: admin.sub,
        action: dto.decision === 'PURGE' ? 'ADMIN_PURGE' : 'ADMIN_APPROVE_CENSORED',
        metadata: { moderator: admin.username },
      }),
    );

    return { id: thread.id, status: thread.status, sanitizedContent: thread.sanitizedContent };
  }

  listRules() {
    return this.ruleRepo.find({ order: { id: 'ASC' } });
  }

  createRule(dto: CreateRuleDto) {
    const rule = this.ruleRepo.create({
      name: dto.name.trim(),
      pattern: dto.pattern,
      action: dto.action,
      isActive: true,
    });
    return this.ruleRepo.save(rule);
  }

  async updateRule(id: number, dto: ToggleRuleDto) {
    const rule = await this.ruleRepo.findOne({ where: { id } });
    if (!rule) throw new NotFoundException('Regla no encontrada.');
    if (dto.isActive !== undefined) rule.isActive = dto.isActive;
    if (dto.action !== undefined) rule.action = dto.action;
    return this.ruleRepo.save(rule);
  }

  listLogs() {
    return this.logRepo.find({
      relations: ['admin'],
      order: { createdAt: 'DESC' },
      take: 40,
    });
  }
}

@ApiTags('Backoffice Admin (Módulo 10)')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('auth/login')
  @ApiOperation({ summary: 'Autenticación JWT para moderadores del Backoffice' })
  login(@Body() dto: AdminLoginDto) {
    return this.adminService.login(dto);
  }

  @Get('kpis')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'KPIs en tiempo real del Backoffice' })
  kpis() {
    return this.adminService.getKpis();
  }

  @Get('queue')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cola de hilos en cuarentena para moderación' })
  queue() {
    return this.adminService.getQueue();
  }

  @Post('threads/:id/moderate')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Aprueba censurado o purga un hilo dejando log de auditoría' })
  moderate(
    @Param('id') id: string,
    @CurrentAdmin() admin: AdminJwtPayload,
    @Body() dto: ModerateThreadDto,
  ) {
    return this.adminService.moderateThread(id, admin, dto);
  }

  @Get('rules')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lista reglas Regex Anti-Doxxing' })
  rules() {
    return this.adminService.listRules();
  }

  @Post('rules')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Crea una nueva regla Regex Anti-Doxxing' })
  createRule(@Body() dto: CreateRuleDto) {
    return this.adminService.createRule(dto);
  }

  @Patch('rules/:id')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activa, desactiva o cambia acción de una regla Regex' })
  updateRule(@Param('id', ParseIntPipe) id: number, @Body() dto: ToggleRuleDto) {
    return this.adminService.updateRule(id, dto);
  }

  @Get('logs')
  @UseGuards(AdminJwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Auditoría de acciones de moderación' })
  logs() {
    return this.adminService.listLogs();
  }
}

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([AdminUser, Thread, EphemeralSession, DoxxRule, ModerationLog]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_ADMIN_SECRET', 'wbds_dev_secret_2026'),
        signOptions: { expiresIn: '12h' },
      }),
    }),
  ],
  controllers: [AdminController],
  providers: [AdminService, AdminJwtGuard],
})
export class AdminModule {}
