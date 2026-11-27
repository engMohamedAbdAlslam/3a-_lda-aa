
import 'reflect-metadata';

import dataSource from '../../data-source.js';
import { seedAdminUser } from './admin-user.seeder.js';
import { seedRoles } from './roles.seeder.js';
import { assignPermissionsToRoles } from './permissions.seeder.js';

type SeedTarget = 'all' | 'roles' | 'admin' | 'permissions';

const SEED_TARGETS: SeedTarget[] = [
  'all',
  'roles',
  'admin',
  'permissions',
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
