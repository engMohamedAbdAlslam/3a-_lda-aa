import type { Relation } from 'typeorm';
import {
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Band } from '../../bands/entities/band.entity.js';
import { User } from '../../users/entities/user.entity.js';

@Entity('user_favorite_bands')
@Index('IDX_user_favorite_bands_band_id', ['bandId'])
@Index('IDX_user_favorite_bands_user_id_created_at', ['userId', 'createdAt'])
export class UserFavoriteBand {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId: string;

  @PrimaryColumn({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @ManyToOne(() => Band, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'band_id' })
  band: Relation<Band>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
