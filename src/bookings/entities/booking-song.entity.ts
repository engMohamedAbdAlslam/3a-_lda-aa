import { Entity, PrimaryColumn } from 'typeorm';

@Entity('booking_songs')
export class BookingSong {
  @PrimaryColumn({ name: 'booking_id', type: 'uuid' })
  bookingId: string;

  @PrimaryColumn({ name: 'song_id', type: 'uuid' })
  songId: string;
}
