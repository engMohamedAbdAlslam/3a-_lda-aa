import * as bcrypt from 'bcrypt';
import type { EntityManager } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { seedAdminUser } from './admin-user.seeder.js';
import { seedRoles } from './roles.seeder.js';

interface FakeState {
  roles: Role[];
  users: User[];
  roleSaves: number;
  userSaves: number;
}

function createFakeManager(state: FakeState) {
  const rolesRepository = {
    findOne: vi.fn(async ({ where }: { where: { name?: string } }) =>
      state.roles.find((role) => role.name === where.name) ?? null,
    ),
    create: vi.fn((data: Partial<Role>) => data as Role),
    save: vi.fn(async (role: Role) => {
      const saved = Object.assign(new Role(), role, {
        id: `role-${state.roles.length + 1}`,
      });
      state.roles.push(saved);
      state.roleSaves += 1;
      return saved;
    }),
  };

  const usersRepository = {
    findOne: vi.fn(async ({ where }: { where: { phone?: string } }) =>
      state.users.find((user) => user.phone === where.phone) ?? null,
    ),
    create: vi.fn((data: Partial<User>) => data as User),
    save: vi.fn(async (user: User) => {
      const saved = Object.assign(new User(), user, {
        id: `user-${state.users.length + 1}`,
      });
      state.users.push(saved);
      state.userSaves += 1;
      return saved;
    }),
  };

  const manager = {
    getRepository: vi.fn((entity: unknown) =>
      entity === Role ? rolesRepository : usersRepository,
    ),
  } as unknown as EntityManager;

  return { manager, rolesRepository, usersRepository };
}

const emptyState = (): FakeState => ({
  roles: [],
  users: [],
  roleSaves: 0,
  userSaves: 0,
});

const originalEnv = { ...process.env };

describe('seeders', () => {
  beforeEach(() => {
    process.env.ADMIN_FULL_NAME = 'System Administrator';
    process.env.ADMIN_PHONE = '0999999999';
    process.env.ADMIN_PASSWORD = 'ChangeThisPassword';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('creates exactly two roles and is idempotent', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);

    const first = await seedRoles(manager);
    const second = await seedRoles(manager);

    expect(first.map((role) => role.name)).toEqual(['admin', 'user']);
    expect(second.map((role) => role.id)).toEqual(first.map((role) => role.id));
    expect(state.roles).toHaveLength(2);
    expect(state.roleSaves).toBe(2);
  });

  it('creates an active admin with a bcrypt hash linked to the admin role', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);

    const admin = await seedAdminUser(manager);
    const adminRole = state.roles.find((role) => role.name === 'admin');

    expect(admin?.roleId).toBe(adminRole?.id);
    expect(admin?.isActive).toBe(true);
    expect(admin?.passwordHash).not.toBe('ChangeThisPassword');
    expect(admin?.passwordHash).toMatch(/^\$2[aby]\$/);
    await expect(
      bcrypt.compare('ChangeThisPassword', admin!.passwordHash),
    ).resolves.toBe(true);
  });

  it('does not duplicate the admin or reset its password on re-run', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);

    const first = await seedAdminUser(manager);
    const second = await seedAdminUser(manager);

    expect(second?.id).toBe(first?.id);
    expect(second?.passwordHash).toBe(first?.passwordHash);
    expect(state.users).toHaveLength(1);
    expect(state.userSaves).toBe(1);
  });

  it('fails clearly when a required admin variable is missing', async () => {
    delete process.env.ADMIN_PASSWORD;
    const { manager } = createFakeManager(emptyState());

    await expect(seedAdminUser(manager)).rejects.toThrow(/ADMIN_PASSWORD/);
  });

  it('skips creation when the phone belongs to another user', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);
    await seedRoles(manager);
    const userRole = state.roles.find((role) => role.name === 'user')!;

    state.users.push({
      id: 'existing-user',
      phone: '0999999999',
      roleId: userRole.id,
    } as User);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const result = await seedAdminUser(manager);

    expect(result?.id).toBe('existing-user');
    expect(state.users).toHaveLength(1);
    expect(state.userSaves).toBe(0);
  });
});
