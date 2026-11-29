import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Role } from './entities/role.entity.js';
import { RolesService } from './roles.service.js';

describe('RolesService', () => {
  let service: RolesService;

  const repository = {
    findOne: vi.fn(),
    create: vi.fn((data: Partial<Role>) => data as Role),
    save: vi.fn(async (role: Role) =>
      Object.assign(new Role(), role, { id: 'role-1' }),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesService,
        { provide: getRepositoryToken(Role), useValue: repository },
      ],
    }).compile();

    service = module.get(RolesService);
  });

  it('finds roles by name and by id', async () => {
    const role = { id: 'role-1', name: 'admin' } as Role;
    repository.findOne.mockResolvedValueOnce(role).mockResolvedValueOnce(role);

    await expect(service.findByName('admin')).resolves.toBe(role);
    await expect(service.findById('role-1')).resolves.toBe(role);
    expect(repository.findOne).toHaveBeenNthCalledWith(1, {
      where: { name: 'admin' },
    });
    expect(repository.findOne).toHaveBeenNthCalledWith(2, {
      where: { id: 'role-1' },
    });
  });

  it('creates a role only when it does not already exist', async () => {
    const existingRole = { id: 'role-1', name: 'admin' } as Role;
    repository.findOne.mockResolvedValueOnce(existingRole);

    await expect(
      service.createIfNotExists({ name: 'admin' }),
    ).resolves.toBe(existingRole);
    expect(repository.save).not.toHaveBeenCalled();

    repository.findOne.mockResolvedValueOnce(null);
    const created = await service.createIfNotExists({
      name: 'user',
      description: 'Default user role',
    });

    expect(repository.create).toHaveBeenCalledWith({
      name: 'user',
      description: 'Default user role',
    });
    expect(created.name).toBe('user');
    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it('getPermissionCodes returns permission codes for a role', async () => {
    const roleWithPermissions = {
      id: 'role-1',
      name: 'admin',
      permissions: [
        { code: 'event_types.create' },
        { code: 'event_types.update' },
      ],
    } as unknown as Role;
    repository.findOne.mockResolvedValueOnce(roleWithPermissions);

    const codes = await service.getPermissionCodes('role-1');

    expect(codes).toEqual(['event_types.create', 'event_types.update']);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 'role-1' },
      relations: { permissions: true },
    });
  });

  it('getPermissionCodes returns empty array when role is not found', async () => {
    repository.findOne.mockResolvedValueOnce(null);

    const codes = await service.getPermissionCodes('role-unknown');

    expect(codes).toEqual([]);
  });
});
