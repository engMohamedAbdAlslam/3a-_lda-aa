import { Injectable } from '@nestjs/common';
import { BandsGateway, BANDS_GATEWAY } from './bands.gateway.js';

interface BandFixture {
  id: string;
  name: string;
}

interface PackageFixture {
  id: string;
  bandId: string;
  name: string;
  price: number;
  durationMinutes: number;
  includedSongsCount: number;
  isActive: boolean;
}

interface AddonFixture {
  id: string;
  bandId: string;
  name: string;
  price: number;
}

interface SongFixture {
  id: string;
  bandId: string;
  title: string;
}

const BANDS: BandFixture[] = [
  { id: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d', name: 'فرقة الأعراس' },
  { id: 'band-2', name: 'فرقة النجوم' },
];

const PACKAGES: PackageFixture[] = [
  {
    id: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d',
    bandId: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d',
    name: 'باقة زفاف أساسية',
    price: 1000,
    durationMinutes: 180,
    includedSongsCount: 10,
    isActive: true,
  },
  {
    id: 'package-2',
    bandId: 'band-1',
    name: 'باقة غير فعّالة',
    price: 500,
    durationMinutes: 60,
    includedSongsCount: 5,
    isActive: false,
  },
  {
    id: 'package-3',
    bandId: 'band-2',
    name: 'باقة حفل عيد ميلاد',
    price: 700,
    durationMinutes: 120,
    includedSongsCount: 8,
    isActive: true,
  },
];

const ADDONS: AddonFixture[] = [
  { id: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d', bandId: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d', name: 'إضاءة إضافية', price: 200 },
  { id: 'addon-2', bandId: 'band-1', name: 'نظام صوت محسن', price: 300 },
  { id: 'addon-3', bandId: 'band-2', name: 'إضافة فرقة أخرى', price: 400 },
];

const SONGS: SongFixture[] = [
  { id: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d', bandId: '6c9ff4d8-5ec0-46ad-9680-926f505ecb6d', title: 'أغنية 1' },
  { id: 'song-2', bandId: 'band-1', title: 'أغنية 2' },
  { id: 'song-3', bandId: 'band-2', title: 'أغنية من فرقة أخرى' },
  { id: 'song-4', bandId: 'band-2', title: 'أغنية أخرى من فرقة أخرى' },
];

// حجوزات مشغولة لأغراض اختبار توفر الوقت
const RESERVED_SLOTS: Array<{ bandId: string; startsAt: Date; endsAt: Date }> = [
  {
    bandId: 'band-1',
    startsAt: new Date('2026-01-15T18:00:00+03:00'),
    endsAt: new Date('2026-01-15T21:00:00+03:00'),
  },
];

@Injectable()
export class MockBandsGateway implements BandsGateway {
  async bandExists(bandId: string): Promise<boolean> {
    return BANDS.some((b) => b.id === bandId);
  }

  async getPackage(packageId: string) {
    return PACKAGES.find((p) => p.id === packageId) ?? null;
  }

  async getBandAddonPrice(bandId: string, addonId: string) {
    const addon = ADDONS.find((a) => a.id === addonId && a.bandId === bandId);
    return addon ? { price: addon.price } : null;
  }

  async songsBelongToBand(bandId: string, songIds: string[]): Promise<boolean> {
    const bandSongIds = SONGS.filter((s) => s.bandId === bandId).map((s) => s.id);
    return songIds.every((id) => bandSongIds.includes(id));
  }

  async isBandAvailable(bandId: string, startsAt: Date, endsAt: Date): Promise<boolean> {
    const conflict = RESERVED_SLOTS.some(
      (slot) =>
        slot.bandId === bandId &&
        startsAt < slot.endsAt &&
        endsAt > slot.startsAt,
    );
    return !conflict;
  }

  async reserveSlot(bandId: string, startsAt: Date, endsAt: Date, bookingId: string): Promise<void> {
    RESERVED_SLOTS.push({ bandId, startsAt, endsAt });
  }

  async releaseSlot(bookingId: string): Promise<void> {
    // implementation omitted for mock
  }
}

export const mockBandsGatewayProvider = {
  provide: BANDS_GATEWAY,
  useClass: MockBandsGateway,
};