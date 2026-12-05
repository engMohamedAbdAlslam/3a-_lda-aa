import * as bcrypt from 'bcrypt';
import type { EntityManager } from 'typeorm';
import { Role } from '../../roles/entities/role.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { Permission } from '../../permissions/entities/permission.entity.js';
import { seedAdminUser } from './admin-user.seeder.js';
import { seedRoles } from './roles.seeder.js';
import { seedPermissions, assignPermissionsToRoles } from './permissions.seeder.js';
import { seedEventTypes, EVENT_TYPE_SEED_NAMES } from './event-types.seeder.js';
import { seedBookingStatuses, BOOKING_STATUS_SEED_NAMES } from './booking-statuses.seeder.js';
import { EventType } from '../../event-types/entities/event-type.entity.js';
import { BookingStatus } from '../../booking-statuses/entities/booking-status.entity.js';

interface FakeState {
  roles: Role[];
  users: User[];
  permissions: Permission[];
  eventTypes: EventType[];
  bookingStatuses: BookingStatus[];
  roleSaves: number;
  userSaves: number;
  permissionSaves: number;
  eventTypeSaves: number;
  bookingStatusSaves: number;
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

  const permissionsRepository = {
    findOne: vi.fn(async ({ where }: { where: { code?: string } }) =>
      state.permissions.find((p) => p.code === where.code) ?? null,
    ),
    create: vi.fn((data: Partial<Permission>) => data as Permission),
    save: vi.fn(async (permission: Permission) => {
      const saved = Object.assign(new Permission(), permission, {
        id: `perm-${state.permissions.length + 1}`,
      });
      state.permissions.push(saved);
      state.permissionSaves += 1;
      return saved;
    }),
  };

  const eventTypesRepository = {
    findOne: vi.fn(async ({ where }: { where: { name?: string } }) =>
      state.eventTypes.find((et) => et.name === where.name) ?? null,
    ),
    create: vi.fn((data: Partial<EventType>) => data as EventType),
    save: vi.fn(async (eventType: EventType) => {
      const saved = Object.assign(new EventType(), eventType, {
        id: `et-${state.eventTypes.length + 1}`,
      });
      state.eventTypes.push(saved);
      state.eventTypeSaves += 1;
      return saved;
    }),
  };

  const bookingStatusesRepository = {
    findOne: vi.fn(async ({ where }: { where: { name?: string } }) =>
      state.bookingStatuses.find((bs) => bs.name === where.name) ?? null,
    ),
    create: vi.fn((data: Partial<BookingStatus>) => data as BookingStatus),
    save: vi.fn(async (bookingStatus: BookingStatus) => {
      const saved = Object.assign(new BookingStatus(), bookingStatus, {
        id: `bs-${state.bookingStatuses.length + 1}`,
      });
      state.bookingStatuses.push(saved);
      state.bookingStatusSaves += 1;
      return saved;
    }),
  };

  const manager = {
    getRepository: vi.fn((entity: unknown) => {
      if (entity === Role) return rolesRepository;
      if (entity === User) return usersRepository;
      if (entity === Permission) return permissionsRepository;
      if (entity === EventType) return eventTypesRepository;
      if (entity === BookingStatus) return bookingStatusesRepository;
      throw new Error(`Unknown repository for ${String(entity)}`);
    }),
  } as unknown as EntityManager;

  return { manager, rolesRepository, usersRepository, permissionsRepository, eventTypesRepository, bookingStatusesRepository };
}

const emptyState = (): FakeState => ({
  roles: [],
  users: [],
  permissions: [],
  eventTypes: [],
  bookingStatuses: [],
  roleSaves: 0,
  userSaves: 0,
  permissionSaves: 0,
  eventTypeSaves: 0,
  bookingStatusSaves: 0,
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

  it('creates event types and is idempotent', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);

    const first = await seedEventTypes(manager);
    const second = await seedEventTypes(manager);

    expect(first.map((et) => et.name)).toEqual(EVENT_TYPE_SEED_NAMES);
    expect(second.map((et) => et.id)).toEqual(first.map((et) => et.id));
    expect(state.eventTypes).toHaveLength(4);
    expect(state.eventTypeSaves).toBe(4);
  });

  it('creates booking statuses and is idempotent', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);

    const first = await seedBookingStatuses(manager);
    const second = await seedBookingStatuses(manager);

    expect(first.map((bs) => bs.name)).toEqual(BOOKING_STATUS_SEED_NAMES);
    expect(second.map((bs) => bs.id)).toEqual(first.map((bs) => bs.id));
    expect(state.bookingStatuses).toHaveLength(7);
    expect(state.bookingStatusSaves).toBe(7);
  });

  it('seeds new booking permissions and assigns them to admin', async () => {
    const state = emptyState();
    const { manager } = createFakeManager(state);

    const permissions = await seedPermissions(manager);
    const permissionCodes = permissions.map((p) => p.code);

    expect(permissionCodes).toContain('event_types.create');
    expect(permissionCodes).toContain('event_types.update');
    expect(permissionCodes).toContain('event_types.delete');
    expect(permissionCodes).toContain('bookings.read');
    expect(permissionCodes).toContain('bookings.update');

    await assignPermissionsToRoles(manager);
    expect(state.permissionSaves).toBeGreaterThanOrEqual(14);
  });
});
