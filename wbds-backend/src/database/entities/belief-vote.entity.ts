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

@Entity('belief_votes')
@Unique('uq_belief_votes_thread_session', ['threadId', 'sessionId'])
export class BeliefVote {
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

  @Column({ name: 'is_real', type: 'boolean' })
  isReal!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
