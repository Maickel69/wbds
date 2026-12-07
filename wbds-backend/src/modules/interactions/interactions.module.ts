import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectDataSource, InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsBoolean } from 'class-validator';
import { DataSource, Repository } from 'typeorm';
import { CurrentSession } from '../../common/decorators/current-session.decorator';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { calculateScovilleScore } from '../../common/utils/scoville.util';
import { BeliefVote } from '../../database/entities/belief-vote.entity';
import { Bookmark } from '../../database/entities/bookmark.entity';
import { EphemeralSession } from '../../database/entities/ephemeral-session.entity';
import { PancaReaction } from '../../database/entities/panca-reaction.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';

export class BeliefVoteDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isReal!: boolean;
}

@Injectable()
export class InteractionsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Thread) private readonly threadRepo: Repository<Thread>,
    @InjectRepository(Bookmark) private readonly bookmarkRepo: Repository<Bookmark>,
  ) {}

  async voteBelief(threadId: string, session: EphemeralSession, isReal: boolean) {
    return this.dataSource.transaction(async (manager) => {
      const thread = await manager.findOne(Thread, { where: { id: threadId } });
      if (!thread || thread.status !== ThreadStatus.ACTIVE) {
        throw new NotFoundException('Hilo no encontrado.');
      }

      const existing = await manager.findOne(BeliefVote, {
        where: { threadId, sessionId: session.id },
      });

      let yesCount = thread.beliefYesCount;
      let noCount = thread.beliefNoCount;

      if (!existing) {
        await manager.save(BeliefVote, manager.create(BeliefVote, { threadId, sessionId: session.id, isReal }));
        if (isReal) yesCount += 1;
        else noCount += 1;
      } else if (existing.isReal !== isReal) {
        await manager.update(BeliefVote, existing.id, { isReal });
        if (isReal) {
          yesCount += 1;
          noCount = Math.max(0, noCount - 1);
        } else {
          noCount += 1;
          yesCount = Math.max(0, yesCount - 1);
        }
      }

      const scovilleScore = calculateScovilleScore({
        pancaCount: thread.pancaCount,
        beliefYesCount: yesCount,
        replyCount: thread.replyCount,
        createdAt: thread.createdAt,
      });

      await manager.update(Thread, thread.id, {
        beliefYesCount: yesCount,
        beliefNoCount: noCount,
        scovilleScore,
      });

      return {
        threadId,
        myBelief: isReal,
        beliefYesCount: yesCount,
        beliefNoCount: noCount,
      };
    });
  }

  async togglePanca(threadId: string, session: EphemeralSession) {
    return this.dataSource.transaction(async (manager) => {
      const thread = await manager.findOne(Thread, { where: { id: threadId } });
      if (!thread || thread.status !== ThreadStatus.ACTIVE) {
        throw new NotFoundException('Hilo no encontrado.');
      }

      const existing = await manager.findOne(PancaReaction, {
        where: { threadId, sessionId: session.id },
      });

      let pancaCount = thread.pancaCount;
      let voted = false;

      if (existing) {
        await manager.delete(PancaReaction, existing.id);
        pancaCount = Math.max(0, pancaCount - 1);
        voted = false;
      } else {
        await manager.save(PancaReaction, manager.create(PancaReaction, { threadId, sessionId: session.id }));
        pancaCount += 1;
        voted = true;
      }

      const scovilleScore = calculateScovilleScore({
        pancaCount,
        beliefYesCount: thread.beliefYesCount,
        replyCount: thread.replyCount,
        createdAt: thread.createdAt,
      });

      await manager.update(Thread, thread.id, { pancaCount, scovilleScore });
      return { threadId, voted, pancaCount, scovilleScore };
    });
  }

  async toggleBookmark(threadId: string, session: EphemeralSession) {
    const thread = await this.threadRepo.findOne({ where: { id: threadId } });
    if (!thread || thread.status === ThreadStatus.REMOVED) {
      throw new NotFoundException('Hilo no encontrado.');
    }

    const existing = await this.bookmarkRepo.findOne({
      where: { threadId, sessionId: session.id },
    });

    if (existing) {
      await this.bookmarkRepo.delete(existing.id);
      return { threadId, saved: false };
    }
    await this.bookmarkRepo.save(this.bookmarkRepo.create({ threadId, sessionId: session.id }));
    return { threadId, saved: true };
  }

  async getVault(session: EphemeralSession) {
    const [savedRows, myThreads] = await Promise.all([
      this.bookmarkRepo.find({
        where: { sessionId: session.id },
        relations: ['thread', 'thread.channel', 'thread.session'],
        order: { createdAt: 'DESC' },
      }),
      this.threadRepo.find({
        where: { sessionId: session.id },
        relations: ['channel'],
        order: { createdAt: 'DESC' },
      }),
    ]);

    return {
      session: {
        id: session.id,
        alias: session.alias,
        avatarEmoji: session.avatarEmoji,
        expiresAt: session.expiresAt,
      },
      savedThreads: savedRows
        .filter((b) => b.thread && b.thread.status === ThreadStatus.ACTIVE)
        .map((b) => ({
          id: b.thread.id,
          alias: b.thread.session?.alias ?? 'Anónimo',
          avatarEmoji: b.thread.session?.avatarEmoji ?? '🕶️',
          channel: b.thread.channel?.name ?? 'Huevadas',
          content: b.thread.sanitizedContent,
          pancaLevel: b.thread.pancaLevel,
          pancaCount: b.thread.pancaCount,
          createdAt: b.thread.createdAt,
        })),
      authoredThreads: myThreads.map((t) => ({
        id: t.id,
        channel: t.channel?.name ?? 'Huevadas',
        content: t.sanitizedContent,
        status: t.status,
        pancaCount: t.pancaCount,
        replyCount: t.replyCount,
        createdAt: t.createdAt,
      })),
    };
  }
}

@ApiTags('Interactions & Mi Baúl')
@Controller()
@UseGuards(EphemeralSessionGuard)
@ApiHeader({ name: 'X-Session-Token', required: true })
export class InteractionsController {
  constructor(private readonly interactionsService: InteractionsService) {}

  @Post('threads/:id/belief')
  @ApiOperation({ summary: 'Vota en la encuesta "¿Te lo crees?" (1 voto por sesión)' })
  voteBelief(
    @Param('id') id: string,
    @CurrentSession() session: EphemeralSession,
    @Body() dto: BeliefVoteDto,
  ) {
    return this.interactionsService.voteBelief(id, session, dto.isReal);
  }

  @Post('threads/:id/panca')
  @ApiOperation({ summary: 'Activa o desactiva reacción Ají Panca' })
  togglePanca(@Param('id') id: string, @CurrentSession() session: EphemeralSession) {
    return this.interactionsService.togglePanca(id, session);
  }

  @Post('threads/:id/bookmark')
  @ApiOperation({ summary: 'Guarda o quita un hilo en Mi Baúl (Módulo 08)' })
  toggleBookmark(@Param('id') id: string, @CurrentSession() session: EphemeralSession) {
    return this.interactionsService.toggleBookmark(id, session);
  }

  @Get('vault')
  @ApiOperation({ summary: 'Devuelve Mi Baúl: guardados y publicaciones de la sesión' })
  getVault(@CurrentSession() session: EphemeralSession) {
    return this.interactionsService.getVault(session);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Thread, BeliefVote, PancaReaction, Bookmark, EphemeralSession]),
  ],
  controllers: [InteractionsController],
  providers: [InteractionsService, EphemeralSessionGuard],
})
export class InteractionsModule {}
