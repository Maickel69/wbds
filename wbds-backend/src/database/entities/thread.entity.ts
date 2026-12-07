import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Channel } from './channel.entity';
import { EphemeralSession } from './ephemeral-session.entity';

export enum ThreadStatus {
  ACTIVE = 'ACTIVE',
  QUARANTINE = 'QUARANTINE',
  REMOVED = 'REMOVED',
}

@Entity('threads')
@Index('idx_threads_status_channel_created', ['status', 'channelId', 'createdAt'])
@Index('idx_threads_status_scoville', ['status', 'scovilleScore'])
@Index('ft_threads_search', ['content', 'sanitizedContent'], { fulltext: true })
export class Thread {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'session_id', type: 'char', length: 36 })
  sessionId!: string;

  @ManyToOne(() => EphemeralSession, { onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: EphemeralSession;

  @Column({ name: 'channel_id', type: 'int' })
  channelId!: number;

  @ManyToOne(() => Channel, { onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'channel_id' })
  channel!: Channel;

  @Column({ type: 'text' })
  content!: string;

  @Column({ name: 'sanitized_content', type: 'text' })
  sanitizedContent!: string;

  @Column({ name: 'panca_level', type: 'tinyint', default: 2 })
  pancaLevel!: number;

  @Column({ type: 'enum', enum: ThreadStatus, default: ThreadStatus.ACTIVE })
  status!: ThreadStatus;

  @Column({ name: 'panca_count', type: 'int', default: 0 })
  pancaCount!: number;

  @Column({ name: 'belief_yes_count', type: 'int', default: 0 })
  beliefYesCount!: number;

  @Column({ name: 'belief_no_count', type: 'int', default: 0 })
  beliefNoCount!: number;

  @Column({ name: 'reply_count', type: 'int', default: 0 })
  replyCount!: number;

  @Column({ name: 'report_count', type: 'int', default: 0 })
  reportCount!: number;

  @Column({ name: 'scoville_score', type: 'double', default: 0 })
  scovilleScore!: number;

  @Column({ name: 'media_url', type: 'varchar', length: 512, nullable: true })
  mediaUrl!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
