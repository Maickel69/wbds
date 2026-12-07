import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Channel } from '../../database/entities/channel.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';

@Injectable()
export class DiscoveryService {
  constructor(
    @InjectRepository(Thread) private readonly threadRepo: Repository<Thread>,
    @InjectRepository(Channel) private readonly channelRepo: Repository<Channel>,
  ) {}

  async getThermometer() {
    const [topThreads, channelStats] = await Promise.all([
      this.threadRepo.find({
        where: { status: ThreadStatus.ACTIVE },
        relations: ['session', 'channel'],
        order: { scovilleScore: 'DESC', pancaCount: 'DESC' },
        take: 15,
      }),
      this.channelRepo
        .createQueryBuilder('c')
        .leftJoin(Thread, 't', 't.channel_id = c.id AND t.status = :status', {
          status: ThreadStatus.ACTIVE,
        })
        .select('c.slug', 'slug')
        .addSelect('c.name', 'name')
        .addSelect('COUNT(t.id)', 'threadsCount')
        .addSelect('COALESCE(SUM(t.panca_count), 0)', 'totalPanca')
        .groupBy('c.id')
        .addGroupBy('c.slug')
        .addGroupBy('c.name')
        .orderBy('totalPanca', 'DESC')
        .addOrderBy('c.id', 'ASC')
        .getRawMany(),
    ]);

    return {
      ranking: topThreads.map((t, index) => ({
        rank: index + 1,
        id: t.id,
        alias: t.session?.alias ?? 'Anónimo',
        avatarEmoji: t.session?.avatarEmoji ?? '🕶️',
        channel: t.channel ? { slug: t.channel.slug, name: t.channel.name } : null,
        content: t.sanitizedContent,
        pancaLevel: t.pancaLevel,
        pancaCount: t.pancaCount,
        beliefYesCount: t.beliefYesCount,
        beliefNoCount: t.beliefNoCount,
        replyCount: t.replyCount,
        scovilleScore: t.scovilleScore,
        temperatureC: Math.min(100, Math.round(45 + t.scovilleScore * 0.55)),
        createdAt: t.createdAt,
      })),
      channels: channelStats.map((c) => ({
        slug: c.slug,
        name: c.name,
        threadsCount: Number(c.threadsCount),
        totalPanca: Number(c.totalPanca),
      })),
    };
  }

  async explore(params: { q?: string; channel?: string; pancaLevel?: number; minBeliefPct?: number }) {
    const qb = this.threadRepo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.session', 's')
      .leftJoinAndSelect('t.channel', 'c')
      .where('t.status = :status', { status: ThreadStatus.ACTIVE });

    if (params.channel && params.channel !== 'todo') {
      qb.andWhere('c.slug = :slug', { slug: params.channel });
    }
    if (params.pancaLevel) {
      qb.andWhere('t.pancaLevel = :lvl', { lvl: params.pancaLevel });
    }
    if (params.q && params.q.trim()) {
      const term = params.q.trim();
      if (term.length >= 3) {
        qb.andWhere(
          'MATCH(t.content, t.sanitized_content) AGAINST (:term IN NATURAL LANGUAGE MODE)',
          { term },
        );
      } else {
        qb.andWhere('t.sanitized_content LIKE :likeTerm', { likeTerm: `%${term}%` });
      }
    }

    const rows = await qb.orderBy('t.scovilleScore', 'DESC').take(40).getMany();
    const minPct = params.minBeliefPct ?? 0;

    return rows
      .map((t) => {
        const totalVotes = t.beliefYesCount + t.beliefNoCount;
        const beliefPct = totalVotes > 0 ? Math.round((t.beliefYesCount / totalVotes) * 100) : 0;
        return {
          id: t.id,
          alias: t.session?.alias ?? 'Anónimo',
          avatarEmoji: t.session?.avatarEmoji ?? '🕶️',
          channel: t.channel ? { slug: t.channel.slug, name: t.channel.name } : null,
          content: t.sanitizedContent,
          pancaLevel: t.pancaLevel,
          pancaCount: t.pancaCount,
          beliefYesCount: t.beliefYesCount,
          beliefNoCount: t.beliefNoCount,
          beliefPct,
          replyCount: t.replyCount,
          scovilleScore: t.scovilleScore,
          createdAt: t.createdAt,
        };
      })
      .filter((item) => item.beliefPct >= minPct);
  }
}

@ApiTags('Discovery (Termómetro & Explorador)')
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('thermometer')
  @ApiOperation({ summary: 'Módulo 06: Ranking en vivo de El Termómetro Scoville/Panca' })
  getThermometer() {
    return this.discoveryService.getThermometer();
  }

  @Get('explore')
  @ApiOperation({ summary: 'Módulo 07: Explorador avanzado y búsqueda FULLTEXT' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'channel', required: false })
  @ApiQuery({ name: 'pancaLevel', required: false })
  @ApiQuery({ name: 'minBeliefPct', required: false })
  explore(
    @Query('q') q?: string,
    @Query('channel') channel?: string,
    @Query('pancaLevel') pancaLevel?: string,
    @Query('minBeliefPct') minBeliefPct?: string,
  ) {
    return this.discoveryService.explore({
      q,
      channel,
      pancaLevel: pancaLevel ? Number(pancaLevel) : undefined,
      minBeliefPct: minBeliefPct ? Number(minBeliefPct) : undefined,
    });
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Thread, Channel])],
  controllers: [DiscoveryController],
  providers: [DiscoveryService],
})
export class DiscoveryModule {}
