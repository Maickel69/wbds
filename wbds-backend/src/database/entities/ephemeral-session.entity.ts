import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum SessionStatus {
  ACTIVE = 'ACTIVE',
  BURNED = 'BURNED',
  EXPIRED = 'EXPIRED',
}

@Entity('ephemeral_sessions')
@Index('idx_ephemeral_sessions_status_expires', ['status', 'expiresAt'])
export class EphemeralSession {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'token_hash', type: 'varchar', length: 128, unique: true })
  tokenHash!: string;

  @Column({ type: 'varchar', length: 80 })
  alias!: string;

  @Column({ name: 'avatar_emoji', type: 'varchar', length: 16 })
  avatarEmoji!: string;

  @Column({ name: 'pin_hash', type: 'varchar', length: 128, nullable: true })
  pinHash!: string | null;

  @Column({ type: 'enum', enum: SessionStatus, default: SessionStatus.ACTIVE })
  status!: SessionStatus;

  @Column({ name: 'expires_at', type: 'datetime' })
  expiresAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
