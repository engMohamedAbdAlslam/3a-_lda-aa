import {
  Column,
  Entity,
  ManyToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { Band } from '../../bands/entities/band.entity.js';

@Entity('performance_types')
export class PerformanceType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @ManyToMany('Band', 'performanceTypes')
  bands: Relation<Band[]>;
}
