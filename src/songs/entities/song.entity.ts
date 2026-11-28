import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { PerformanceType } from '../../performance-types/entities/performance-type.entity.js';

@Entity('songs')
@Index('IDX_songs_performance_type_id', ['performanceTypeId'])
export class Song {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'performance_type_id', type: 'uuid' })
  performanceTypeId: string;

  @ManyToOne('PerformanceType', 'songs', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'performance_type_id' })
  performanceType: Relation<PerformanceType>;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
