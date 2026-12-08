import type { Relation } from 'typeorm';

import { Band } from './band.entity.js';
import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

@Entity('songs')
@Index('IDX_songs_band_id', ['bandId'])
export class Song {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @ManyToOne(() => Band, (band) => band.songs, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'band_id' })
  band: Relation<Band>;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
