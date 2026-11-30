import { Column, Entity, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Band } from './band.entity.js';

@Entity('performance_types')
export class PerformanceType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @ManyToMany(() => Band, (band) => band.performanceTypes)
  bands: Band[];
}
