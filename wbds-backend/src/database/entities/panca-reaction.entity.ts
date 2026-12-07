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

@Entity('panca_reactions')
@Unique('uq_panca_reactions_thread_session', ['threadId', 'sessionId'])
export class PancaReaction {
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

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
