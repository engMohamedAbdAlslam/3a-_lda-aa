import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('booking_addons')
export class BookingAddon {
  @PrimaryColumn({ name: 'booking_id', type: 'uuid' })
  bookingId: string;

  @PrimaryColumn({ name: 'addon_id', type: 'uuid' })
  addonId: string;

  @Column({ name: 'quantity', type: 'int' })
  quantity: number;

  @Column({ name: 'unit_price', type: 'decimal', precision: 12, scale: 2 })
  unitPrice: number;
}
