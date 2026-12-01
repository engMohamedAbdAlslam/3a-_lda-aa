import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Style } from './style.entity.js';

@Entity('event_performances')
export class EventPerformance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'integer', name: 'duration_minutes' })
  durationMinutes: number;

  @Column({ type: 'integer', name: 'default_performers_count' })
  defaultPerformersCount: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    name: 'estimated_price',
    nullable: true,
  })
  estimatedPrice: string | null;

  @ManyToOne(() => Style, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'style_id' })
  style: Style;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
