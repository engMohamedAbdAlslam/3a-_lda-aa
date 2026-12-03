import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToMany,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  JoinTable,
} from 'typeorm';
import { BandMedia } from './band-media.entity.js';
import { Song } from './song.entity.js';
import { BandPackage } from './band-package.entity.js';
import { Addon } from './addon.entity.js';
import { BandContact } from './band-contact.entity.js';
import { PerformanceType } from './performance-type.entity.js';
@Entity('bands')
@Index('IDX_bands_created_at', ['createdAt'])
export class Band {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'band_type', type: 'varchar', length: 50 })
  bandType: string;

  @Column({ name: 'base_price', type: 'numeric', precision: 10, scale: 2, default: 0 })
  basePrice: string;

  @Column({ name: 'genre_id', type: 'uuid', nullable: true })
  genreId: string | null;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId: string | null;

  @Column({ name: 'band_composition', type: 'text', nullable: true })
  bandComposition: string | null;

  @Column({ name: 'member_count', type: 'int', nullable: true })
  memberCount: number | null;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  properties: Record<string, unknown>;

  @OneToMany(() => BandMedia, (media) => media.band, { cascade: true })
  media: BandMedia[];

  @OneToMany(() => Song, (song) => song.band, { cascade: true })
  songs: Song[];

  @OneToMany(() => BandPackage, (item) => item.band, { cascade: true })
  packages: BandPackage[];

  @OneToMany(() => Addon, (item) => item.band, { cascade: true })
  addons: Addon[];

  @OneToMany(() => BandContact, (item) => item.band, { cascade: true })
  contacts: BandContact[];

  @ManyToMany(() => PerformanceType, (type) => type.bands)
  @JoinTable({
    name: 'band_performance_types',
    joinColumn: { name: 'band_id', referencedColumnName: 'id' },
    inverseJoinColumn: {
      name: 'performance_type_id',
      referencedColumnName: 'id',
    },
  })
  performanceTypes: PerformanceType[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
