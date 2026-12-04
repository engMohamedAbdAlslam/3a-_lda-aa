import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { BANDS_GATEWAY } from '../src/integrations/bands/bands.gateway.js';
import type { BandsGateway } from '../src/integrations/bands/bands.gateway.js';

const BAND_ID = 'd6265dd2-48a6-4db4-88cf-6878b69d1732';
const PACKAGE_ID = '6feefb21-d105-460c-93d7-e54b0506f7e5';

describe('RealBandsGateway (database)', () => {
  let app: INestApplication;
  let gateway: BandsGateway;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    gateway = app.get<BandsGateway>(BANDS_GATEWAY);
  });

  afterAll(async () => {
    await app.close();
  });

  it('reads the active package with a numeric price and links it to its band', async () => {
    await expect(gateway.bandExists(BAND_ID)).resolves.toBe(true);

    await expect(gateway.getPackage(PACKAGE_ID)).resolves.toEqual({
      id: PACKAGE_ID,
      bandId: BAND_ID,
      name: 'الباقة التجريبية',
      price: 1500,
      durationMinutes: 120,
      includedSongsCount: 4,
      isActive: true,
    });

    await expect(gateway.songsBelongToBand(BAND_ID, [])).resolves.toBe(true);
  });

  it('reads the availability table through the new entity', async () => {
    const startsAt = new Date('2031-01-10T15:00:00.000Z');
    const endsAt = new Date('2031-01-10T18:00:00.000Z');

    await expect(gateway.isBandAvailable(BAND_ID, startsAt, endsAt)).resolves.toBe(true);
  });
});
