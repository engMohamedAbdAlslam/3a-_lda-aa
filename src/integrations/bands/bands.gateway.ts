import type { EntityManager } from 'typeorm';

export interface BandsGateway {
  bandExists(bandId: string): Promise<boolean>;
  getPackage(packageId: string): Promise<{
    id: string;
    bandId: string;
    name: string;
    price: number;
    durationMinutes: number;
    includedSongsCount: number;
    isActive: boolean;
  } | null>;
  getBandAddonPrice(bandId: string, addonId: string): Promise<{
    price: number;
  } | null>;
  songsBelongToBand(bandId: string, songIds: string[]): Promise<boolean>;
  isBandAvailable(
    bandId: string,
    startsAt: Date,
    endsAt: Date,
    manager?: EntityManager,
  ): Promise<boolean>;
  reserveSlot(
    bandId: string,
    startsAt: Date,
    endsAt: Date,
    bookingId: string,
    manager?: EntityManager,
  ): Promise<void>;
  releaseSlot(bookingId: string, manager?: EntityManager): Promise<void>;
}

export const BANDS_GATEWAY = 'BANDS_GATEWAY';
