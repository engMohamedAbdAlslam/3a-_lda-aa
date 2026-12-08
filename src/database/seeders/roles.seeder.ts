import type { EntityManager } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';

export const SEEDED_ROLE_NAMES = ['admin', 'user'] as const;

const ROLE_DESCRIPTIONS: Record<(typeof SEEDED_ROLE_NAMES)[number], string> = {
  admin: 'Administrator role',
  user: 'Default user role',
};

export async function seedRoles(manager: EntityManager): Promise<Role[]> {
  const rolesRepository = manager.getRepository(Role);
  const roles: Role[] = [];

  for (const name of SEEDED_ROLE_NAMES) {
    let role = await rolesRepository.findOne({ where: { name } });

    if (!role) {
      role = await rolesRepository.save(
        rolesRepository.create({ name, description: ROLE_DESCRIPTIONS[name] }),
      );
    }

    roles.push(role);
  }

  return roles;
}
