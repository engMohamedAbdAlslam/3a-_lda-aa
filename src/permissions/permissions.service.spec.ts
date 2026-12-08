import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Permission } from './entities/permission.entity.js';
import { PermissionsService } from './permissions.service.js';

describe('PermissionsService', () => {
  let service: PermissionsService;

  const repository = {
    findOne: vi.fn(),
    find: vi.fn(),
    create: vi.fn((data: Partial<Permission>) => data as Permission),
    save: vi.fn(async (permission: Permission) =>
      Object.assign(new Permission(), permission, { id: 'perm-1' }),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermissionsService,
        { provide: getRepositoryToken(Permission), useValue: repository },
      ],
    }).compile();

    service = module.get(PermissionsService);
  });

  it('finds permissions by code, id and lists them', async () => {
    const permission = { id: 'perm-1', code: 'users.read' } as Permission;
    repository.findOne.mockResolvedValueOnce(permission).mockResolvedValueOnce(permission);
    repository.find.mockResolvedValue([permission]);

    await expect(service.findByCode('users.read')).resolves.toBe(permission);
    await expect(service.findById('perm-1')).resolves.toBe(permission);
    await expect(service.findAll()).resolves.toEqual([permission]);
    expect(repository.findOne).toHaveBeenNthCalledWith(1, {
      where: { code: 'users.read' },
    });
    expect(repository.findOne).toHaveBeenNthCalledWith(2, {
      where: { id: 'perm-1' },
    });
    expect(repository.find).toHaveBeenCalledWith({ order: { code: 'ASC' } });
  });

  it('creates a permission only when its code is unused', async () => {
    repository.findOne.mockResolvedValueOnce(null);

    const created = await service.createIfNotExists({
      name: 'Read users',
      code: 'users.read',
    });

    expect(repository.create).toHaveBeenCalledWith({
      name: 'Read users',
      code: 'users.read',
      description: null,
    });
    expect(created.code).toBe('users.read');
    expect(repository.save).toHaveBeenCalledTimes(1);

    repository.findOne.mockResolvedValueOnce(created);
    await expect(
      service.createIfNotExists({
        name: 'Read users',
        code: 'users.read',
      }),
    ).resolves.toBe(created);
    expect(repository.save).toHaveBeenCalledTimes(1);
  });
});
