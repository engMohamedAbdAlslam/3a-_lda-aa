import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity.js';
import { RolesService } from '../roles/roles.service.js';
import { AdminUsersService } from './admin-users.service.js';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto.js';

describe('AdminUsersService', () => {
  let service: AdminUsersService;
  const usersRepository = {
    findAndCount: vi.fn(),
    findOne: vi.fn(),
    save: vi.fn(),
  };
  const rolesService = {
    findByName: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminUsersService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
        { provide: RolesService, useValue: rolesService },
      ],
    }).compile();
    service = module.get(AdminUsersService);
  });

  const mockUser = (overrides = {}): User =>
    ({
      id: 'user-1',
      fullName: 'Test User',
      phone: '0501234567',
      passwordHash: 'hashed',
      roleId: 'role-1',
      role: { id: 'role-1', name: 'user' },
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    }) as User;

  describe('findAll', () => {
    it('returns paginated users with default page and limit', async () => {
      const dto: PaginationQueryDto = {};
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      const result = await service.findAll(dto);
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(usersRepository.findAndCount).toHaveBeenCalledWith({
        where: {},
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 20,
        relations: { role: true },
      });
    });

    it('filters by role name', async () => {
      const dto: PaginationQueryDto = { role: 'admin' };
      rolesService.findByName.mockResolvedValue({ id: 'role-admin', name: 'admin' } as any);
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll(dto);
      expect(rolesService.findByName).toHaveBeenCalledWith('admin');
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg.roleId).toBe('role-admin');
    });

    it('throws BadRequestException when role does not exist', async () => {
      const dto: PaginationQueryDto = { role: 'nonexistent' };
      rolesService.findByName.mockResolvedValue(null);
      await expect(service.findAll(dto)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('filters by isActive', async () => {
      const dto: PaginationQueryDto = { isActive: true };
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      const result = await service.findAll(dto);
      expect(result.items).toHaveLength(1);
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg.isActive).toBe(true);
    });

    it('orders by createdAt descending', async () => {
      const dto: PaginationQueryDto = {};
      usersRepository.findAndCount.mockResolvedValue([[], 0]);
      await service.findAll(dto);
      const callArg = usersRepository.findAndCount.mock.calls[0][0];
      expect(callArg.order).toEqual({ createdAt: 'DESC' });
    });

    it('searches by full name or phone using OR conditions', async () => {
      const dto: PaginationQueryDto = { search: 'Sara' };
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);

      await service.findAll(dto);

      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;

      expect(Array.isArray(whereArg)).toBe(true);
      expect(whereArg).toHaveLength(2);
      expect(whereArg[0].fullName).toBeDefined();
      expect(whereArg[0].phone).toBeUndefined();
      expect(whereArg[1].phone).toBeDefined();
      expect(whereArg[1].fullName).toBeUndefined();
    });

    it('combines search conditions with role and isActive filters', async () => {
      const dto: PaginationQueryDto = {
        search: 'Sara',
        role: 'admin',
        isActive: true,
      };

      rolesService.findByName.mockResolvedValue({
        id: 'role-admin',
        name: 'admin',
      } as any);
      usersRepository.findAndCount.mockResolvedValue([[], 0]);

      await service.findAll(dto);

      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;

      expect(Array.isArray(whereArg)).toBe(true);
      expect(whereArg[0].roleId).toBe('role-admin');
      expect(whereArg[0].isActive).toBe(true);
      expect(whereArg[1].roleId).toBe('role-admin');
      expect(whereArg[1].isActive).toBe(true);
    });
  });

  describe('findOne', () => {
    it('returns a user by id', async () => {
      const user = mockUser();
      usersRepository.findOne.mockResolvedValue(user);
      const result = await service.findOne('user-1');
      expect(result).toEqual({
        id: 'user-1',
        fullName: 'Test User',
        phone: '0501234567',
        role: 'user',
        isActive: true,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });
      expect(usersRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        relations: { role: true },
      });
    });

    it('throws NotFoundException when user not found', async () => {
      usersRepository.findOne.mockResolvedValue(null);
      await expect(service.findOne('unknown')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    it('activates a user successfully', async () => {
      const user = mockUser({ isActive: false });
      usersRepository.findOne.mockResolvedValue(user);
      usersRepository.save.mockResolvedValue({ ...user, isActive: true });
      const result = await service.updateStatus('user-1', true, 'admin-1');
      expect(result.isActive).toBe(true);
      expect(usersRepository.save).toHaveBeenCalled();
    });

    it('throws ForbiddenException when admin deactivates themselves', async () => {
      await expect(service.updateStatus('admin-1', false, 'admin-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('throws NotFoundException when user not found', async () => {
      usersRepository.findOne.mockResolvedValue(null);
      await expect(service.updateStatus('unknown', true, 'admin-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('setting the same value returns 200', async () => {
      const user = mockUser({ isActive: true });
      usersRepository.findOne.mockResolvedValue(user);
      usersRepository.save.mockResolvedValue(user);
      const result = await service.updateStatus('user-1', true, 'admin-1');
      expect(result.isActive).toBe(true);
    });
  });

  describe('updateRole', () => {
    it('changes user role successfully', async () => {
      const user = mockUser();
      const adminRole = { id: 'role-admin', name: 'admin' };
      usersRepository.findOne.mockResolvedValue(user);
      rolesService.findByName.mockResolvedValue(adminRole as any);
      usersRepository.save.mockResolvedValue({ ...user, roleId: 'role-admin', role: adminRole });
      const result = await service.updateRole('user-1', 'admin', 'admin-1');
      expect(result.role).toBe('admin');
      expect(rolesService.findByName).toHaveBeenCalledWith('admin');
    });

    it('throws BadRequestException when role does not exist', async () => {
      usersRepository.findOne.mockResolvedValue(mockUser());
      rolesService.findByName.mockResolvedValue(null);
      await expect(service.updateRole('user-1', 'nonexistent', 'admin-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws ForbiddenException when admin changes their own role', async () => {
      await expect(service.updateRole('admin-1', 'user', 'admin-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('throws NotFoundException when user not found', async () => {
      usersRepository.findOne.mockResolvedValue(null);
      rolesService.findByName.mockResolvedValue({ id: 'role-admin', name: 'admin' } as any);
      await expect(service.updateRole('unknown', 'admin', 'admin-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('setting the same role returns 200', async () => {
      const user = mockUser();
      usersRepository.findOne.mockResolvedValue(user);
      rolesService.findByName.mockResolvedValue(user.role as any);
      usersRepository.save.mockResolvedValue(user);
      const result = await service.updateRole('user-1', 'user', 'admin-1');
      expect(result.role).toBe('user');
    });
  });

  describe('search', () => {
    it('searches by full name', async () => {
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll({ search: 'Test' });
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(Array.isArray(whereArg)).toBe(true);
      expect(whereArg).toHaveLength(2);
      expect(whereArg[0].fullName.value).toBe('%Test%');
      expect(whereArg[1].phone.value).toBe('%Test%');
    });

    it('searches by phone', async () => {
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll({ search: '0501' });
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg[0].fullName.value).toBe('%0501%');
      expect(whereArg[1].phone.value).toBe('%0501%');
    });

    it('escapes percent', async () => {
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll({ search: '%' });
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg[0].fullName.value).toBe('%\\%%');
      expect(whereArg[1].phone.value).toBe('%\\%%');
    });

    it('escapes underscore', async () => {
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll({ search: '_' });
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg[0].fullName.value).toBe('%\\_%');
      expect(whereArg[1].phone.value).toBe('%\\_%');
    });

    it('escapes backslash', async () => {
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll({ search: '\\' });
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg[0].fullName.value).toBe('%\\\\%');
      expect(whereArg[1].phone.value).toBe('%\\\\%');
    });

    it('combines search with role and status filters', async () => {
      rolesService.findByName.mockResolvedValue({ id: 'role-admin', name: 'admin' } as any);
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      await service.findAll({ search: 'Test', role: 'admin', isActive: true });
      const whereArg = usersRepository.findAndCount.mock.calls[0][0].where;
      expect(whereArg).toHaveLength(2);
      for (const condition of whereArg) {
        expect(condition.roleId).toBe('role-admin');
        expect(condition.isActive).toBe(true);
      }
      expect(whereArg[0].fullName.value).toBe('%Test%');
      expect(whereArg[1].phone.value).toBe('%Test%');
    });

    it('does not expose passwordHash', async () => {
      usersRepository.findAndCount.mockResolvedValue([[mockUser()], 1]);
      const result = await service.findAll({ search: 'Test' });
      expect(result.items[0]).not.toHaveProperty('passwordHash');
    });
  });
});
