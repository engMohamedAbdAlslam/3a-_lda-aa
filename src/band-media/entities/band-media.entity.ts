import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import type { Band } from '../../bands/entities/band.entity.js';

export enum BandMediaType {
  IMAGE = 'image',
  VIDEO = 'video',
}

@Entity('band_media')
@Check('CHK_band_media_type', `"media_type" IN ('image', 'video')`)
@Index('IDX_band_media_band_id', ['bandId'])
export class BandMedia {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @ManyToOne('Band', 'media', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'band_id' })
  band: Relation<Band>;

  @Column({ name: 'media_url', type: 'text' })
  mediaUrl: string;

  @Column({ name: 'media_type', type: 'varchar', length: 10 })
  mediaType: BandMediaType;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
