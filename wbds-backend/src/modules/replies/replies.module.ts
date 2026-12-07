import {
  BadRequestException,
  Body,
  Controller,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource, InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CurrentSession } from '../../common/decorators/current-session.decorator';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { calculateScovilleScore } from '../../common/utils/scoville.util';
import { EphemeralSession } from '../../database/entities/ephemeral-session.entity';
import { Reply, ReplyStatus } from '../../database/entities/reply.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';
import { AntiDoxxModule, AntiDoxxService } from '../anti-doxx/anti-doxx.module';
import { CreateReplyDto } from './replies.dto';

@Injectable()
export class RepliesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Thread) private readonly threadRepo: Repository<Thread>,
    @InjectRepository(Reply) private readonly replyRepo: Repository<Reply>,
    private readonly antiDoxxService: AntiDoxxService,
  ) {}

  async create(threadId: string, session: EphemeralSession, dto: CreateReplyDto) {
    const thread = await this.threadRepo.findOne({ where: { id: threadId } });
    if (!thread || thread.status !== ThreadStatus.ACTIVE) {
      throw new NotFoundException('Hilo no disponible para responder.');
    }

    let depth = 0;
    if (dto.parentReplyId) {
      const parent = await this.replyRepo.findOne({
        where: { id: dto.parentReplyId, threadId: thread.id, status: ReplyStatus.ACTIVE },
      });
      if (!parent) {
        throw new BadRequestException('La respuesta padre no existe en este hilo.');
      }
      depth = Math.min(3, parent.depth + 1);
    }

    const doxxCheck = await this.antiDoxxService.inspectAndSanitize(dto.content.trim(), true);
    if (!doxxCheck.allowed) {
      throw new UnprocessableEntityException({
        message: doxxCheck.blockedReason,
        triggeredRules: doxxCheck.triggeredNames,
      });
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const replyEntity = manager.create(Reply, {
        threadId: thread.id,
        parentReplyId: dto.parentReplyId ?? null,
        sessionId: session.id,
        content: doxxCheck.sanitizedText,
        depth,
        status: ReplyStatus.ACTIVE,
      });
      const created = await manager.save(replyEntity);

      const nextReplyCount = thread.replyCount + 1;
      await manager.update(Thread, thread.id, {
        replyCount: nextReplyCount,
        scovilleScore: calculateScovilleScore({
          pancaCount: thread.pancaCount,
          beliefYesCount: thread.beliefYesCount,
          replyCount: nextReplyCount,
          createdAt: thread.createdAt,
        }),
      });

      return created;
    });

    return {
      id: saved.id,
      threadId: saved.threadId,
      parentReplyId: saved.parentReplyId,
      alias: session.alias,
      avatarEmoji: session.avatarEmoji,
      content: saved.content,
      depth: saved.depth,
      createdAt: saved.createdAt,
      redactedRules: doxxCheck.triggeredNames,
    };
  }
}

@ApiTags('Replies (Detalle de Hilo)')
@Controller('threads/:threadId/replies')
export class RepliesController {
  constructor(private readonly repliesService: RepliesService) {}

  @Post()
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Publica una respuesta en el árbol del hilo (Módulo 05)' })
  create(
    @Param('threadId') threadId: string,
    @CurrentSession() session: EphemeralSession,
    @Body() dto: CreateReplyDto,
  ) {
    return this.repliesService.create(threadId, session, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Thread, Reply, EphemeralSession]), AntiDoxxModule],
  controllers: [RepliesController],
  providers: [RepliesService, EphemeralSessionGuard],
})
export class RepliesModule {}
