import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { UsersService } from '../../users/users.service.js';
import { JwtStrategy } from './jwt.strategy.js';

describe('JwtStrategy', () => {
  const usersService = { findById: vi.fn() };
  const configService = { getOrThrow: vi.fn(() => 'test-secret') };
  let strategy: JwtStrategy;

  beforeEach(() => {
    vi.clearAllMocks();
    strategy = new JwtStrategy(
      configService as unknown as ConfigService,
      usersService as unknown as UsersService,
    );
  });

  it('loads the current role from the database', async () => {
    usersService.findById.mockResolvedValue({
      id: 'user-1',
      phone: '0999999999',
      isActive: true,
      role: { name: 'admin' },
    });

    await expect(strategy.validate({ sub: 'user-1' })).resolves.toEqual({
      id: 'user-1',
      phone: '0999999999',
      role: 'admin',
    });
    expect(usersService.findById).toHaveBeenCalledWith('user-1');
  });

  it('rejects inactive users', async () => {
    usersService.findById.mockResolvedValue({ isActive: false });

    await expect(strategy.validate({ sub: 'user-1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
