import type { Relation } from 'typeorm';

import { Band } from './band.entity.js';
import {
  Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';

@Entity('addons')
@Index('IDX_addons_band_id', ['bandId'])
export class Addon {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @ManyToOne(() => Band, (band) => band.addons, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'band_id' })
  band: Relation<Band>;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  price: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
