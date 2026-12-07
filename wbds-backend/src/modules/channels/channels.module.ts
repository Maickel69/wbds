import { Controller, Get, Module } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Channel } from '../../database/entities/channel.entity';

@ApiTags('Channels')
@Controller('channels')
export class ChannelsController {
  constructor(
    @InjectRepository(Channel)
    private readonly channelRepo: Repository<Channel>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista los canales disponibles de Wbds' })
  findAll() {
    return this.channelRepo.find({ order: { id: 'ASC' } });
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Channel])],
  controllers: [ChannelsController],
  exports: [TypeOrmModule],
})
export class ChannelsModule {}
