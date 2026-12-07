import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CurrentSession } from '../../common/decorators/current-session.decorator';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { OptionalSessionGuard } from '../../common/guards/optional-session.guard';
import { calculateScovilleScore } from '../../common/utils/scoville.util';
import { BeliefVote } from '../../database/entities/belief-vote.entity';
import { Bookmark } from '../../database/entities/bookmark.entity';
import { Channel } from '../../database/entities/channel.entity';
import { EphemeralSession } from '../../database/entities/ephemeral-session.entity';
import { ModerationLog } from '../../database/entities/moderation-log.entity';
import { PancaReaction } from '../../database/entities/panca-reaction.entity';
import { Reply, ReplyStatus } from '../../database/entities/reply.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';
import { AntiDoxxModule, AntiDoxxService } from '../anti-doxx/anti-doxx.module';
import { CreateThreadDto, ListThreadsQueryDto } from './threads.dto';

@Injectable()
export class ThreadsService {
  constructor(
    @InjectRepository(Thread) private readonly threadRepo: Repository<Thread>,
    @InjectRepository(Channel) private readonly channelRepo: Repository<Channel>,
    @InjectRepository(Reply) private readonly replyRepo: Repository<Reply>,
    @InjectRepository(BeliefVote) private readonly beliefRepo: Repository<BeliefVote>,
    @InjectRepository(PancaReaction) private readonly pancaRepo: Repository<PancaReaction>,
    @InjectRepository(Bookmark) private readonly bookmarkRepo: Repository<Bookmark>,
    @InjectRepository(ModerationLog) private readonly modLogRepo: Repository<ModerationLog>,
    private readonly antiDoxxService: AntiDoxxService,
  ) {}

  private async getSessionFlags(threadIds: string[], sessionId?: string) {
    if (!sessionId || threadIds.length === 0) {
      return {
        votedSet: new Set<string>(),
        savedSet: new Set<string>(),
        beliefMap: new Map<string, boolean>(),
      };
    }

    const [votes, reactions, bookmarks] = await Promise.all([
      this.beliefRepo.find({ where: { sessionId, threadId: In(threadIds) } }),
      this.pancaRepo.find({ where: { sessionId, threadId: In(threadIds) } }),
      this.bookmarkRepo.find({ where: { sessionId, threadId: In(threadIds) } }),
    ]);

    return {
      votedSet: new Set(reactions.map((r) => r.threadId)),
      savedSet: new Set(bookmarks.map((b) => b.threadId)),
      beliefMap: new Map(votes.map((v) => [v.threadId, v.isReal])),
    };
  }

  private serializeThread(
    t: Thread,
    flags: {
      votedSet: Set<string>;
      savedSet: Set<string>;
      beliefMap: Map<string, boolean>;
    },
  ) {
    return {
      id: t.id,
      alias: t.session?.alias ?? 'Anónimo',
      avatarEmoji: t.session?.avatarEmoji ?? '🕶️',
      channel: t.channel
        ? { id: t.channel.id, slug: t.channel.slug, name: t.channel.name }
        : { id: t.channelId, slug: 'huevadas', name: 'Huevadas' },
      content: t.sanitizedContent,
      pancaLevel: t.pancaLevel,
      status: t.status,
      pancaCount: t.pancaCount,
      beliefYesCount: t.beliefYesCount,
      beliefNoCount: t.beliefNoCount,
      replyCount: t.replyCount,
      reportCount: t.reportCount,
      scovilleScore: t.scovilleScore,
      mediaUrl: t.mediaUrl,
      createdAt: t.createdAt,
      voted: flags.votedSet.has(t.id),
      saved: flags.savedSet.has(t.id),
      myBelief: flags.beliefMap.has(t.id) ? flags.beliefMap.get(t.id)! : null,
    };
  }

  async list(query: ListThreadsQueryDto, session?: EphemeralSession) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.threadRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.session', 's')
      .leftJoinAndSelect('t.channel', 'c')
      .where('t.status = :status', { status: ThreadStatus.ACTIVE });

    if (query.channel && query.channel !== 'todo') {
      qb.andWhere('c.slug = :slug', { slug: query.channel });
    }
    if (query.pancaLevel) {
      qb.andWhere('t.pancaLevel = :lvl', { lvl: query.pancaLevel });
    }
    if (query.q && query.q.trim()) {
      const term = query.q.trim();
      if (term.length >= 3) {
        qb.andWhere(
          'MATCH(t.content, t.sanitized_content) AGAINST (:term IN NATURAL LANGUAGE MODE)',
          { term },
        );
      } else {
        qb.andWhere('t.sanitized_content LIKE :likeTerm', { likeTerm: `%${term}%` });
      }
    }

    if (query.sort === 'hot') {
      qb.orderBy('t.scovilleScore', 'DESC').addOrderBy('t.createdAt', 'DESC');
    } else if (query.sort === 'real') {
      qb.orderBy('t.beliefYesCount', 'DESC').addOrderBy('t.createdAt', 'DESC');
    } else {
      qb.orderBy('t.createdAt', 'DESC');
    }

    qb.skip((page - 1) * limit).take(limit);
    const [items, total] = await qb.getManyAndCount();
    const flags = await this.getSessionFlags(
      items.map((i) => i.id),
      session?.id,
    );

    return {
      total,
      page,
      limit,
      items: items.map((t) => this.serializeThread(t, flags)),
    };
  }

  async create(session: EphemeralSession, dto: CreateThreadDto) {
    const channel = await this.channelRepo.findOne({ where: { slug: dto.channelSlug } });
    if (!channel) {
      throw new BadRequestException(`Canal desconocido: ${dto.channelSlug}`);
    }

    const doxxCheck = await this.antiDoxxService.inspectAndSanitize(dto.content.trim(), true);
    if (!doxxCheck.allowed) {
      throw new UnprocessableEntityException({
        message: doxxCheck.blockedReason,
        triggeredRules: doxxCheck.triggeredNames,
      });
    }

    const now = new Date();
    const status = doxxCheck.quarantine ? ThreadStatus.QUARANTINE : ThreadStatus.ACTIVE;

    const entity = this.threadRepo.create({
      sessionId: session.id,
      channelId: channel.id,
      content: dto.content.trim(),
      sanitizedContent: doxxCheck.sanitizedText,
      pancaLevel: dto.pancaLevel,
      status,
      pancaCount: 1,
      scovilleScore: calculateScovilleScore({
        pancaCount: 1,
        beliefYesCount: 0,
        replyCount: 0,
        createdAt: now,
      }),
      mediaUrl: dto.mediaUrl ?? null,
    });

    const saved = await this.threadRepo.save(entity);
    await this.pancaRepo.save(
      this.pancaRepo.create({ threadId: saved.id, sessionId: session.id }),
    );

    if (doxxCheck.triggeredRuleIds.length > 0) {
      await this.modLogRepo.save(
        this.modLogRepo.create({
          threadId: saved.id,
          adminId: null,
          action: doxxCheck.quarantine ? 'AUTO_QUARANTINE_REGEX' : 'AUTO_REDACT_REGEX',
          metadata: { rules: doxxCheck.triggeredNames },
        }),
      );
    }

    const hydrated = await this.threadRepo.findOne({
      where: { id: saved.id },
      relations: ['session', 'channel'],
    });

    return {
      quarantined: status === ThreadStatus.QUARANTINE,
      redactedRules: doxxCheck.triggeredNames,
      thread: this.serializeThread(hydrated!, {
        votedSet: new Set([saved.id]),
        savedSet: new Set(),
        beliefMap: new Map(),
      }),
    };
  }

  async findOne(id: string, session?: EphemeralSession) {
    const thread = await this.threadRepo.findOne({
      where: { id },
      relations: ['session', 'channel'],
    });
    if (!thread || thread.status === ThreadStatus.REMOVED) {
      throw new NotFoundException('Hilo no encontrado o eliminado.');
    }

    const [flags, replies] = await Promise.all([
      this.getSessionFlags([thread.id], session?.id),
      this.replyRepo.find({
        where: { threadId: thread.id, status: ReplyStatus.ACTIVE },
        relations: ['session'],
        order: { createdAt: 'ASC' },
      }),
    ]);

    return {
      ...this.serializeThread(thread, flags),
      replies: replies.map((r) => ({
        id: r.id,
        threadId: r.threadId,
        parentReplyId: r.parentReplyId,
        alias: r.session?.alias ?? 'Anónimo',
        avatarEmoji: r.session?.avatarEmoji ?? '🕶️',
        content: r.content,
        depth: r.depth,
        createdAt: r.createdAt,
      })),
    };
  }
}

@ApiTags('Threads (Muro & Publicador)')
@Controller('threads')
export class ThreadsController {
  constructor(private readonly threadsService: ThreadsService) {}

  @Get()
  @UseGuards(OptionalSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: false })
  @ApiOperation({ summary: 'Lista hilos públicos con filtros por canal, orden y búsqueda' })
  list(@Query() query: ListThreadsQueryDto, @CurrentSession() session?: EphemeralSession) {
    return this.threadsService.list(query, session);
  }

  @Post()
  @UseGuards(EphemeralSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: true })
  @ApiOperation({ summary: 'Publica un hilo pasando por el escudo Anti-Doxxing' })
  create(@CurrentSession() session: EphemeralSession, @Body() dto: CreateThreadDto) {
    return this.threadsService.create(session, dto);
  }

  @Get(':id')
  @UseGuards(OptionalSessionGuard)
  @ApiHeader({ name: 'X-Session-Token', required: false })
  @ApiOperation({ summary: 'Obtiene detalle del hilo con árbol de respuestas' })
  findOne(@Param('id') id: string, @CurrentSession() session?: EphemeralSession) {
    return this.threadsService.findOne(id, session);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Thread,
      Channel,
      Reply,
      BeliefVote,
      PancaReaction,
      Bookmark,
      ModerationLog,
      EphemeralSession,
    ]),
    AntiDoxxModule,
  ],
  controllers: [ThreadsController],
  providers: [ThreadsService, OptionalSessionGuard, EphemeralSessionGuard],
  exports: [ThreadsService, TypeOrmModule],
})
export class ThreadsModule {}
