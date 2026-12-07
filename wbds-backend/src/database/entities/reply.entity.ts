import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { EphemeralSession } from './ephemeral-session.entity';
import { Thread } from './thread.entity';

export enum ReplyStatus {
  ACTIVE = 'ACTIVE',
  REMOVED = 'REMOVED',
}

@Entity('replies')
@Index('idx_replies_thread_created', ['threadId', 'createdAt'])
@Index('idx_replies_parent', ['parentReplyId'])
export class Reply {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'thread_id', type: 'char', length: 36 })
  threadId!: string;

  @ManyToOne(() => Thread, { onDelete: 'CASCADE', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread!: Thread;

  @Column({ name: 'parent_reply_id', type: 'char', length: 36, nullable: true })
  parentReplyId!: string | null;

  @ManyToOne(() => Reply, { nullable: true, onDelete: 'SET NULL', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'parent_reply_id' })
  parentReply!: Reply | null;

  @Column({ name: 'session_id', type: 'char', length: 36 })
  sessionId!: string;

  @ManyToOne(() => EphemeralSession, { onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: EphemeralSession;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'tinyint', default: 0 })
  depth!: number;

  @Column({ type: 'enum', enum: ReplyStatus, default: ReplyStatus.ACTIVE })
  status!: ReplyStatus;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
