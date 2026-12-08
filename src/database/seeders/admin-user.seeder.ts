import * as bcrypt from 'bcrypt';
import type { EntityManager } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { seedRoles } from './roles.seeder.js';

const PASSWORD_HASH_ROUNDS = 12;
const REQUIRED_ENV_VARS = [
  'ADMIN_FULL_NAME',
  'ADMIN_PHONE',
  'ADMIN_PASSWORD',
] as const;

export async function seedAdminUser(
  manager: EntityManager,
): Promise<User | null> {
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key]?.trim(),
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  const roles = await seedRoles(manager);
  const adminRole = roles.find((role: Role) => role.name === 'admin');

  if (!adminRole) {
    throw new Error('Admin role could not be resolved after seeding roles');
  }

  const fullName = process.env.ADMIN_FULL_NAME!.trim();
  const phone = process.env.ADMIN_PHONE!.trim();
  const password = process.env.ADMIN_PASSWORD!;

  const usersRepository = manager.getRepository(User);
  const existingUser = await usersRepository.findOne({ where: { phone } });

  if (existingUser) {
    if (existingUser.roleId !== adminRole.id) {
      console.warn(
        `ADMIN_PHONE belongs to user ${existingUser.id}; skipping to avoid a duplicate account.`,
      );
    }

    return existingUser;
  }

  const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS);

  return usersRepository.save(
    usersRepository.create({
      fullName,
      phone,
      passwordHash,
      roleId: adminRole.id,
      isActive: true,
    }),
  );
}
