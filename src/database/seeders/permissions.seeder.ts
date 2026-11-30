
import type { EntityManager } from 'typeorm';

import { Permission } from '../../permissions/entities/permission.entity.js';
import { Role } from '../../roles/entities/role.entity.js';
import { seedRoles } from './roles.seeder.js';

const PERMISSIONS = [
  {
    name: 'Read Users',
    code: 'users.read',
    description: 'View users',
  },
  {
    name: 'Create Users',
    code: 'users.create',
    description: 'Create new users',
  },
  {
    name: 'Update Users',
    code: 'users.update',
    description: 'Update existing users',
  },
  {
    name: 'Delete Users',
    code: 'users.delete',
    description: 'Delete users',
  },
  {
    name: 'Read Roles',
    code: 'roles.read',
    description: 'View roles',
  },
  {
    name: 'Create Roles',
    code: 'roles.create',
    description: 'Create new roles',
  },
  {
    name: 'Update Roles',
    code: 'roles.update',
    description: 'Update existing roles',
  },
  {
    name: 'Delete Roles',
    code: 'roles.delete',
    description: 'Delete roles',
  },
  {
    name: 'Read Permissions',
    code: 'permissions.read',
    description: 'View permissions',
  },
  {
    name: 'Manage Permissions',
    code: 'permissions.manage',
    description: 'Manage permissions',
  },
  {
    name: 'Create Event Types',
    code: 'event_types.create',
    description: 'Create event types',
  },
  {
    name: 'Update Event Types',
    code: 'event_types.update',
    description: 'Update event types',
  },
  {
    name: 'Delete Event Types',
    code: 'event_types.delete',
    description: 'Delete event types',
  },
  {
    name: 'Create Bands',
    code: 'bands.create',
    description: 'Create bands and their card content',
  },
  {
    name: 'Update Bands',
    code: 'bands.update',
    description: 'Update bands and their card content',
  },
  {
    name: 'Delete Bands',
    code: 'bands.delete',
    description: 'Delete bands',
  },
  {
    name: 'Read Bookings',
    code: 'bookings.read',
    description: 'Read bookings',
  },
  {
    name: 'Update Bookings',
    code: 'bookings.update',
    description: 'Update bookings',
  },
] as const;

export async function seedPermissions(
  manager: EntityManager,
): Promise<Permission[]> {
  const permissionsRepository = manager.getRepository(Permission);

  const permissions: Permission[] = [];

  for (const data of PERMISSIONS) {
    let permission = await permissionsRepository.findOne({
      where: { code: data.code },
    });

    if (!permission) {
      permission = permissionsRepository.create(data);
      permission = await permissionsRepository.save(permission);
    }

    permissions.push(permission);
  }

  return permissions;
}

export async function assignPermissionsToRoles(
  manager: EntityManager,
): Promise<void> {
  const roles = await seedRoles(manager);
  const permissions = await seedPermissions(manager);

  const adminRole = roles.find((role) => role.name === 'admin');
  const userRole = roles.find((role) => role.name === 'user');

  if (!adminRole || !userRole) {
    throw new Error('Required roles were not found');
  }

  const rolesRepository = manager.getRepository(Role);

  // Admin receives all permissions.
  adminRole.permissions = permissions;
  await rolesRepository.save(adminRole);

  // User receives no administrative permissions by default.
  // Existing user permissions are intentionally preserved.
}
