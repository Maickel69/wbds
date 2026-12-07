import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AdminUser } from './admin-user.entity';
import { Thread } from './thread.entity';

@Entity('moderation_logs')
@Index('idx_moderation_logs_thread', ['threadId'])
@Index('idx_moderation_logs_admin', ['adminId'])
@Index('idx_moderation_logs_created', ['createdAt'])
export class ModerationLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'thread_id', type: 'char', length: 36, nullable: true })
  threadId!: string | null;

  @ManyToOne(() => Thread, { nullable: true, onDelete: 'SET NULL', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'thread_id' })
  thread!: Thread | null;

  @Column({ name: 'admin_id', type: 'char', length: 36, nullable: true })
  adminId!: string | null;

  @ManyToOne(() => AdminUser, { nullable: true, onDelete: 'SET NULL', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'admin_id' })
  admin!: AdminUser | null;

  @Column({ type: 'varchar', length: 80 })
  action!: string;

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;
}
