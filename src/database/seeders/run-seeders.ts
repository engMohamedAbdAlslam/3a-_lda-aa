import 'reflect-metadata';

import dataSource from '../../data-source.js';

import { seedAdminUser } from './admin-user.seeder.js';
import { seedBookingStatuses } from './booking-statuses.seeder.js';
import { seedEventTypes } from './event-types.seeder.js';
import { seedRoles } from './roles.seeder.js';
import { assignPermissionsToRoles } from './permissions.seeder.js';

import { seedBands } from './bands.seeder.js';
import { seedSongs } from './songs.seeder.js';
import { seedPerformanceTypes } from './performance-types.seeder.js';

type SeedTarget =
  | 'all'
  | 'roles'
  | 'admin'
  | 'permissions'
  | 'event-types'
  | 'booking-statuses'
  | 'bands'
  | 'songs'
  | 'performance-types';

const SEED_TARGETS: SeedTarget[] = [
  'all',
  'roles',
  'admin',
  'permissions',
  'event-types',
  'booking-statuses',
  'bands',
  'songs',
  'performance-types',
];

async function runSeeders(target: SeedTarget): Promise<void> {
  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }

  try {
    await dataSource.transaction(async (manager) => {
      if (target === 'all' || target === 'roles') {
        const roles = await seedRoles(manager);
        console.log(
          `Roles seeded: ${roles.map((role) => role.name).join(', ')}`,
        );
      }

      if (target === 'all' || target === 'admin') {
        const admin = await seedAdminUser(manager);
        console.log(
          admin
            ? `Admin user ready (${admin.phone})`
            : 'Admin user was not created',
        );
      }

      if (target === 'all' || target === 'permissions') {
        await assignPermissionsToRoles(manager);
        console.log('Permissions seeded and assigned successfully');
      }

      if (target === 'all' || target === 'event-types') {
        const eventTypes = await seedEventTypes(manager);
        console.log(
          `Event types seeded: ${eventTypes.map((eventType) => eventType.name).join(', ')}`,
        );
      }

      if (target === 'all' || target === 'booking-statuses') {
        const statuses = await seedBookingStatuses(manager);
        console.log(
          `Booking statuses seeded: ${statuses.map((status) => status.name).join(', ')}`,
        );
      }

      if (target === 'all' || target === 'bands') {
        const bands = await seedBands(manager);
        console.log(
          `Bands seeded: ${bands.map((band) => band.name).join(', ')}`,
        );
      }

      if (target === 'all' || target === 'performance-types') {
        const performanceTypes = await seedPerformanceTypes(manager);
        console.log(
          `Performance types seeded: ${performanceTypes.length}`,
        );
      }

      if (target === 'all' || target === 'songs') {
        const inserted = await seedSongs(manager);
        console.log(`Songs seeded: ${inserted} new songs`);
      }
    });
  } finally {
    await dataSource.destroy();
  }
}

const requestedTarget = (process.argv[2] ?? 'all') as SeedTarget;

if (!SEED_TARGETS.includes(requestedTarget)) {
  throw new Error(
    `Unknown seeder target "${requestedTarget}". Use: ${SEED_TARGETS.join(', ')}`,
  );
}

try {
  await runSeeders(requestedTarget);
} catch (error) {
  console.error('Seeding failed:', error);
  process.exitCode = 1;
}
