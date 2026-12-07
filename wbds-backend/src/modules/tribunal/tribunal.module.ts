import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectDataSource, InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { CurrentSession } from '../../common/decorators/current-session.decorator';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { OptionalSessionGuard } from '../../common/guards/optional-session.guard';
import { EphemeralSession } from '../../database/entities/ephemeral-session.entity';
import { ModerationLog } from '../../database/entities/moderation-log.entity';
import { Report, ReportReason } from '../../database/entities/report.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';
import { TribunalDecision, TribunalVote } from '../../database/entities/tribunal-vote.entity';

export class CreateReportDto {
  @ApiProperty({ enum: ReportReason })
  @IsEnum(ReportReason)
  reason!: ReportReason;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class CastTribunalVoteDto {
  @ApiProperty({ enum: TribunalDecision })
  @IsEnum(TribunalDecision)
  decision!: TribunalDecision;
}

const QUARANTINE_THRESHOLD = 3;

@Injectable()
export class TribunalService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Thread) private readonly threadRepo: Repository<Thread>,
    @InjectRepository(TribunalVote) private readonly voteRepo: Repository<TribunalVote>,
  ) {}

  async reportThread(threadId: string, session: EphemeralSession, dto: CreateReportDto) {
    return this.dataSource.transaction(async (manager) => {
      const thread = await manager.findOne(Thread, { where: { id: threadId } });
      if (!thread || thread.status === ThreadStatus.REMOVED) {
        throw new NotFoundException('Hilo no encontrado.');
      }

      const existing = await manager.findOne(Report, {
        where: { threadId, sessionId: session.id },
      });
      if (existing) {
        throw new ConflictException('Ya reportaste este hilo con tu sesión actual.');
      }

      await manager.save(
        Report,
        manager.create(Report, {
          threadId,
          sessionId: session.id,
          reason: dto.reason,
          note: dto.note?.trim() ?? null,
        }),
      );

      const nextReports = thread.reportCount + 1;
      const movedToQuarantine =
        nextReports >= QUARANTINE_THRESHOLD && thread.status === ThreadStatus.ACTIVE;

      await manager.update(Thread, thread.id, {
        reportCount: nextReports,
        status: movedToQuarantine ? ThreadStatus.QUARANTINE : thread.status,
      });

      if (movedToQuarantine) {
        await manager.save(
          ModerationLog,
          manager.create(ModerationLog, {
            threadId: thread.id,
            adminId: null,
            action: 'AUTO_QUARANTINE_REPORTS',
            metadata: { reports: nextReports, reason: dto.reason },
          }),
        );
      }

      return {
        threadId,
        reportCount: nextReports,
        quarantined: movedToQuarantine || thread.status === ThreadStatus.QUARANTINE,
      };
    });
  }

  async listCases(session?: EphemeralSession) {
    const cases = await this.threadRepo.find({
      where: { status: ThreadStatus.QUARANTINE },
      relations: ['channel', 'session'],
      order: { reportCount: 'DESC', createdAt: 'DESC' },
    });

    const enriched = await Promise.all(
      cases.map(async (c) => {
        const votes = await this.voteRepo.find({ where: { threadId: c.id } });
        const deleteVotes = votes.filter((v) => v.decision === TribunalDecision.DELETE).length;
        const censorKeepVotes = votes.filter(
          (v) => v.decision === TribunalDecision.CENSOR_KEEP,
        ).length;
        const myVote = session ? votes.find((v) => v.sessionId === session.id) : undefined;

        return {
          id: c.id,
          alias: c.session?.alias ?? 'Anónimo',
          channel: c.channel ? { slug: c.channel.slug, name: c.channel.name } : null,
          sanitizedContent: c.sanitizedContent,
          reportCount: c.reportCount,
          deleteVotes,
          censorKeepVotes,
          myDecision: myVote?.decision ?? null,
          createdAt: c.createdAt,
        };
      }),
    );

    return enriched;
  }

  async voteCase(threadId: string, session: EphemeralSession, dto: CastTribunalVoteDto) {
    const thread = await this.threadRepo.findOne({ where: { id: threadId } });
    if (!thread || thread.status !== ThreadStatus.QUARANTINE) {
      throw new BadRequestException('Este hilo no está en evaluación del tribunal.');
    }

    const existing = await this.voteRepo.findOne({
      where: { threadId, sessionId: session.id },
    });
    if (existing) {
      existing.decision = dto.decision;
      await this.voteRepo.save(existing);
    } else {
      await this.voteRepo.save(
        this.voteRepo.create({ threadId, sessionId: session.id, decision: dto.decision }),
      );
    }

    const votes = await this.voteRepo.find({ where: { threadId } });
    const deleteVotes = votes.filter((v) => v.decision === TribunalDecision.DELETE).length;
    const censorKeepVotes = votes.filter((v) => v.decision === TribunalDecision.CENSOR_KEEP).length;

    return { threadId, myDecision: dto.decision, deleteVotes, censorKeepVotes };
  }
}

@ApiTags('Tribunal Anti-Doxxing (Módulo 09)')
@Controller()
export class TribunalController {
  constructor(private readonly tribunalService: TribunalService) {}

  @Post('threads/:id/reports')
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Envía reporte ciudadano; al 3.º pasa a cuarentena preventiva' })
  report(
    @Param('id') id: string,
    @CurrentSession() session: EphemeralSession,
    @Body() dto: CreateReportDto,
  ) {
    return this.tribunalService.reportThread(id, session, dto);
  }

  @Get('tribunal/cases')
  @UseGuards(OptionalSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: false })
  @ApiOperation({ summary: 'Lista casos actualmente en cuarentena preventiva' })
  cases(@CurrentSession() session?: EphemeralSession) {
    return this.tribunalService.listCases(session);
  }

  @Post('tribunal/cases/:id/vote')
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Voto del jurado comunitario: DELETE o CENSOR_KEEP' })
  vote(
    @Param('id') id: string,
    @CurrentSession() session: EphemeralSession,
    @Body() dto: CastTribunalVoteDto,
  ) {
    return this.tribunalService.voteCase(id, session, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Thread, Report, TribunalVote, ModerationLog, EphemeralSession])],
  controllers: [TribunalController],
  providers: [TribunalService, EphemeralSessionGuard, OptionalSessionGuard],
})
export class TribunalModule {}
