import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BookingStatus } from '../../booking-statuses/entities/booking-status.entity.js';
import { EventType } from '../../event-types/entities/event-type.entity.js';
import { User } from '../../users/entities/user.entity.js';

@Entity('bookings')
@Index('IDX_bookings_user_id_created_at', ['userId', 'createdAt'])
@Index('IDX_bookings_band_id_event_date', ['bandId', 'eventDate'])
@Index('IDX_bookings_status_id', ['statusId'])
@Index('IDX_bookings_status_id_deposit_due_at', ['statusId', 'depositDueAt'])
@Index('IDX_bookings_status_id_event_date', ['statusId', 'eventDate'])
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @JoinColumn({ name: 'user_id' })
  @ManyToOne(() => User)
  user: User;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'band_id', type: 'uuid' })
  bandId: string;

  @Column({ name: 'package_id', type: 'uuid', nullable: true })
  packageId: string | null;

  @JoinColumn({ name: 'event_type_id' })
  @ManyToOne(() => EventType)
  eventType: EventType;

  @Column({ name: 'event_type_id', type: 'uuid' })
  eventTypeId: string;

  @JoinColumn({ name: 'status_id' })
  @ManyToOne(() => BookingStatus)
  status: BookingStatus;

  @Column({ name: 'status_id', type: 'uuid' })
  statusId: string;

  @Column({ type: 'varchar', length: 20,name :'booking_type' })
  bookingType: 'package' | 'custom';

  @Column({ name: 'event_date', type: 'date' })
  eventDate: Date;

  @Column({ name: 'start_time', type: 'time' })
  startTime: Date;

  @Column({ name: 'end_time', type: 'time' })
  endTime: Date;

  @Column({ name: 'guest_count', type: 'int' })
  guestCount: number;

  @Column({ name: 'duration_minutes', type: 'int' })
  durationMinutes: number;

  @Column({ name: 'venue_type', type: 'varchar', length: 50 })
  venueType: string;

  @Column({ name: 'venue_address', type: 'text' })
  venueAddress: string;

  @Column({ name: 'total_price', type: 'decimal', precision: 12, scale: 2, default: 0 })
  totalPrice: number;

  @Column({ name: 'deposit_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  depositAmount: number;

  @Column({ name: 'special_request', type: 'text', nullable: true })
  specialRequest: string | null;

  @Column({ name: 'extra_song_request', type: 'text', nullable: true })
  extraSongRequest: string | null;

  @Column({ name: 'deposit_due_at', type: 'timestamptz', nullable: true })
  depositDueAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
