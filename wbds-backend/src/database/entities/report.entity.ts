import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { EphemeralSession } from './ephemeral-session.entity';
import { Thread } from './thread.entity';

export enum ReportReason {
  DOXXING = 'DOXXING',
  HARASSMENT = 'HARASSMENT',
  SPAM = 'SPAM',
}

@Entity('reports')
@Unique('uq_reports_thread_session', ['threadId', 'sessionId'])
export class Report {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'thread_id', type: 'char', length: 36 })
  threadId!: string;

  @ManyToOne(() => Thread, { onDelete: 'CASCADE', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread!: Thread;

  @Column({ name: 'session_id', type: 'char', length: 36 })
  sessionId!: string;

  @ManyToOne(() => EphemeralSession, { onDelete: 'CASCADE', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: EphemeralSession;

  @Column({ type: 'enum', enum: ReportReason })
  reason!: ReportReason;

  @Column({ type: 'text', nullable: true })
  note!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
