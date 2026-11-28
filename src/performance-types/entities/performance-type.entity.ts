import {
  Column,
  Entity,
  ManyToMany,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { Band } from '../../bands/entities/band.entity.js';
import type { Song } from '../../songs/entities/song.entity.js';

@Entity('performance_types')
export class PerformanceType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ManyToMany('Band', 'performanceTypes')
  bands: Relation<Band[]>;

  @OneToMany('Song', 'performanceType')
  songs: Relation<Song[]>;
}
