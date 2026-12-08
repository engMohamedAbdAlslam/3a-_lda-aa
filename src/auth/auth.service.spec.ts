
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Role } from '../roles/entities/role.entity.js';
import { RolesService } from '../roles/roles.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { AuthService } from './auth.service.js';

const userRole = { id: 'role-user', name: 'user' } as Role;
const adminRole = { id: 'role-admin', name: 'admin' } as Role;

function makeUser(role: Role, passwordHash: string): User {
  return {
    id: 'user-1',
    fullName: 'Test User',
    phone: '0999999999',
    email: null,
    passwordHash,
    roleId: role.id,
    role,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as User;
}

describe('AuthService', () => {
  let service: AuthService;

  const usersService = {
    findByPhone: vi.fn(),
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  };

  const rolesService = {
    findByName: vi.fn(),
  };

  const jwtService = {
    signAsync: vi.fn(async () => 'signed-token'),
    verifyAsync: vi.fn(),
  };

  const configService = {
    getOrThrow: vi.fn(() => 'test-secret'),
  };

  const refreshTokensRepository = {
    create: vi.fn((data: Partial<RefreshToken>) => data as RefreshToken),
    save: vi.fn(async (token: RefreshToken) => token),
    find: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    refreshTokensRepository.find.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: RolesService, useValue: rolesService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: refreshTokensRepository,
        },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  it('assigns the user role on register and signs a minimal payload', async () => {
    rolesService.findByName.mockResolvedValue(userRole);

    usersService.create.mockImplementation(
      async (data: Partial<User>) =>
        Object.assign(new User(), makeUser(userRole, 'hash'), data),
    );

    const result = await service.register({
      fullName: '  New User  ',
      phone: ' 0999999999 ',
      password: 'password123',
    });

    expect(rolesService.findByName).toHaveBeenCalledWith('user');

    expect(usersService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '0999999999',
        roleId: 'role-user',
        fullName: 'New User',
      }),
    );

    expect(result.user).toMatchObject({
      id: 'user-1',
      role: 'user',
    });

    expect(jwtService.signAsync).toHaveBeenCalledWith(
      { sub: 'user-1' },
      expect.anything(),
    );
  });

  it('fails clearly when the default role is missing', async () => {
    rolesService.findByName.mockResolvedValue(null);

    await expect(
      service.register({
        fullName: 'New User',
        phone: '0999999999',
        password: 'password123',
      }),
    ).rejects.toThrow(/roles seeder/);
  });

  it('logs in an admin and exposes the role name', async () => {
    const passwordHash = await bcrypt.hash('password123', 4);

    usersService.findByPhone.mockResolvedValue(
      makeUser(adminRole, passwordHash),
    );

    const result = await service.login({
      phone: '0999999999',
      password: 'password123',
    });

    expect(result.user).toMatchObject({ role: 'admin' });

    expect(jwtService.signAsync).toHaveBeenCalledWith(
      { sub: 'user-1' },
      expect.anything(),
    );
  });

  it('logs in using email and normalizes its case', async () => {
    const passwordHash = await bcrypt.hash('password123', 4);
    const user = Object.assign(makeUser(userRole, passwordHash), {
      email: 'test@example.com',
    });

    usersService.findByEmail.mockResolvedValue(user);

    const result = await service.login({
      email: ' TEST@example.com ',
      password: 'password123',
    });

    expect(usersService.findByEmail).toHaveBeenCalledWith('test@example.com');
    expect(result.user).toMatchObject({
      email: 'test@example.com',
      role: 'user',
    });
  });

  it('keeps refresh working with a sub-only token payload', async () => {
    const passwordHash = await bcrypt.hash('password123', 4);
    const token = 'refresh-token';

    jwtService.verifyAsync.mockResolvedValue({ sub: 'user-1' });

    usersService.findById.mockResolvedValue(
      makeUser(userRole, passwordHash),
    );

    refreshTokensRepository.find.mockResolvedValue([
      {
        id: 'token-1',
        tokenHash: await bcrypt.hash(token, 4),
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
      } as RefreshToken,
    ]);

    const result = await service.refresh(token);

    expect(result.user).toMatchObject({ role: 'user' });

    expect(refreshTokensRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        revokedAt: expect.any(Date),
      }),
    );
  });

  it('returns the role name from getMe', async () => {
    usersService.findById.mockResolvedValue(
      makeUser(adminRole, 'irrelevant-hash'),
    );

    await expect(service.getMe('user-1')).resolves.toMatchObject({
      role: 'admin',
    });
  });

  it('revokes all matching records when duplicate refresh tokens exist', async () => {
    const passwordHash = await bcrypt.hash('password123', 4);
    const token = 'duplicate-refresh-token';

    const tokenHash1 = await bcrypt.hash(token, 4);
    const tokenHash2 = await bcrypt.hash(token, 4);

    jwtService.verifyAsync.mockResolvedValue({ sub: 'user-1' });

    usersService.findById.mockResolvedValue(
      makeUser(userRole, passwordHash),
    );

    refreshTokensRepository.find.mockResolvedValue([
      {
        id: 'token-1',
        tokenHash: tokenHash1,
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
      } as RefreshToken,
      {
        id: 'token-2',
        tokenHash: tokenHash2,
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
      } as RefreshToken,
    ]);

    await service.refresh(token);

    expect(refreshTokensRepository.save).toHaveBeenCalledTimes(3);

    expect(refreshTokensRepository.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        id: 'token-1',
        revokedAt: expect.any(Date),
      }),
    );

    expect(refreshTokensRepository.save).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        id: 'token-2',
        revokedAt: expect.any(Date),
      }),
    );
  });
});
