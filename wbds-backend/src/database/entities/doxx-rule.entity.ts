import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum DoxxAction {
  BLOCK = 'BLOCK',
  REDACT = 'REDACT',
  QUARANTINE = 'QUARANTINE',
}

@Entity('doxx_rules')
export class DoxxRule {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 100, unique: true })
  name!: string;

  @Column({ type: 'varchar', length: 255 })
  pattern!: string;

  @Column({ type: 'enum', enum: DoxxAction, default: DoxxAction.REDACT })
  action!: DoxxAction;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'hits_count', type: 'int', default: 0 })
  hitsCount!: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt!: Date;
}
