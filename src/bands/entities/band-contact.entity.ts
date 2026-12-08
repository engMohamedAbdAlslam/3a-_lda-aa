import type { Relation } from 'typeorm';

import { Band } from './band.entity.js';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

@Entity('band_contacts')
export class BandContact {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @ManyToOne(() => Band, (band) => band.contacts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'band_id' })
  band: Relation<Band>;

  @Column({ name: 'contact_type', type: 'varchar', length: 50 })
  contactType: string;

  @Column({ name: 'contact_value', type: 'varchar', length: 255 })
  contactValue: string;
}
