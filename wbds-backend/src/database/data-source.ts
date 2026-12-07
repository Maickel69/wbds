import 'dotenv/config';
import { DataSource } from 'typeorm';
import { ALL_ENTITIES } from './entities';

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USERNAME ?? 'root',
  password: process.env.DB_PASSWORD ?? 'wbds_root_2026',
  database: process.env.DB_NAME ?? 'wbds',
  charset: 'utf8mb4',
  synchronize: false,
  logging: false,
  extra: {
    allowPublicKeyRetrieval:
      (process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL ?? 'true') === 'true',
  },
  entities: ALL_ENTITIES,
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
