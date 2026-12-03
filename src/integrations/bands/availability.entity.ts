import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('availability')
@Index('IDX_availability_band_id_starts_at_ends_at', ['bandId', 'startsAt', 'endsAt'])
@Index('UQ_availability_booking_id', ['bookingId'], { unique: true })
export class Availability {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamptz' })
  endsAt: Date;

  @Column({ name: 'booking_id', type: 'uuid', nullable: true })
  bookingId: string | null;
}
