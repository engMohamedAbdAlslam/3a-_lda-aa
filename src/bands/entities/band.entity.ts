import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Genre } from '../../genres/entities/genre.entity.js';
import { Category } from '../../categories/entities/category.entity.js';
import { BandMedia } from '../../band-media/entities/band-media.entity.js';
import { BandContact } from '../../band-contacts/entities/band-contact.entity.js';
import { PerformanceType } from '../../performance-types/entities/performance-type.entity.js';

@Entity('bands')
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

  @Column({ name: 'member_count', type: 'integer', nullable: true })
  memberCount: number | null;

  @Column({ name: 'band_composition', type: 'varchar', length: 20, nullable: true })
  bandComposition: 'male' | 'female' | 'mixed' | null;

  @Column({ name: 'genre_id', type: 'uuid', nullable: true })
  genreId: string | null;

  @ManyToOne(() => Genre, (genre) => genre.bands, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'genre_id' })
  genre: Genre | null;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId: string | null;

  @ManyToOne(() => Category, (category) => category.bands, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'category_id' })
  category: Category | null;

  @OneToMany(() => BandMedia, (media) => media.band)
  media: BandMedia[];

  @OneToMany(() => BandContact, (contact) => contact.band)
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
