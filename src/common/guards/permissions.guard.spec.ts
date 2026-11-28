import { ForbiddenException } from '@nestjs/common';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesService } from '../../roles/roles.service.js';
import { PermissionsGuard } from './permissions.guard.js';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;

  const reflector = {
    get: vi.fn(),
  };

  const rolesService = {
    findByName: vi.fn(),
    getPermissionCodes: vi.fn(),
  };

  const mockContext = (user: AuthenticatedUser | null) => ({
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
    getHandler: () => ({}),
  } as unknown as ExecutionContext);

  beforeEach(() => {
    vi.clearAllMocks();
    guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      rolesService as unknown as RolesService,
    );
  });

  it('allows access when no permissions are required', async () => {
    reflector.get.mockReturnValueOnce(undefined);

    const result = await guard.canActivate(mockContext({ id: 'u1', phone: '0999', role: 'user' }));

    expect(result).toBe(true);
  });

  it('allows access when user has all required permissions', async () => {
    reflector.get.mockReturnValueOnce(['event_types.create']);
    rolesService.findByName.mockResolvedValueOnce({ id: 'role-admin', name: 'admin' } as any);
    rolesService.getPermissionCodes.mockResolvedValueOnce([
      'event_types.create',
      'event_types.update',
    ]);

    const result = await guard.canActivate(
      mockContext({ id: 'u1', phone: '0999', role: 'admin' }),
    );

    expect(result).toBe(true);
    expect(rolesService.findByName).toHaveBeenCalledWith('admin');
    expect(rolesService.getPermissionCodes).toHaveBeenCalledWith('role-admin');
  });

  it('forbids access when user is missing a required permission', async () => {
    reflector.get.mockReturnValueOnce(['event_types.delete']);
    rolesService.findByName.mockResolvedValueOnce({ id: 'role-user', name: 'user' } as any);
    rolesService.getPermissionCodes.mockResolvedValueOnce([]);

    await expect(
      guard.canActivate(mockContext({ id: 'u1', phone: '0999', role: 'user' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('forbids access when user role is not found', async () => {
    reflector.get.mockReturnValueOnce(['event_types.create']);
    rolesService.findByName.mockResolvedValueOnce(null);

    await expect(
      guard.canActivate(mockContext({ id: 'u1', phone: '0999', role: 'unknown' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
