import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ALL_ENTITIES } from './database/entities';
import { AdminModule } from './modules/admin/admin.module';
import { AntiDoxxModule } from './modules/anti-doxx/anti-doxx.module';
import { ChannelsModule } from './modules/channels/channels.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { HealthModule } from './modules/health/health.module';
import { InteractionsModule } from './modules/interactions/interactions.module';
import { RepliesModule } from './modules/replies/replies.module';
import { ThreadsModule } from './modules/threads/threads.module';
import { TribunalModule } from './modules/tribunal/tribunal.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { VestidorModule } from './modules/vestidor/vestidor.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 90,
      },
    ]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get<string>('DB_HOST', '127.0.0.1'),
        port: Number(config.get<string>('DB_PORT', '3306')),
        username: config.get<string>('DB_USERNAME', 'root'),
        password: config.get<string>('DB_PASSWORD', 'wbds_root_2026'),
        database: config.get<string>('DB_NAME', 'wbds'),
        charset: 'utf8mb4',
        entities: ALL_ENTITIES,
        synchronize: config.get<string>('DB_SYNC', 'false') === 'true',
        extra: {
          allowPublicKeyRetrieval:
            config.get<string>('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', 'true') === 'true',
        },
      }),
    }),
    HealthModule,
    VestidorModule,
    ChannelsModule,
    AntiDoxxModule,
    ThreadsModule,
    RepliesModule,
    InteractionsModule,
    DiscoveryModule,
    TribunalModule,
    UploadsModule,
    AdminModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
