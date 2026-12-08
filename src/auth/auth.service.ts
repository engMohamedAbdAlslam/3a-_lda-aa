
import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { RolesService } from '../roles/roles.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

interface JwtPayload {
  sub: string;
}

interface RefreshJwtPayload extends JwtPayload {
  jti?: string;
}

@Injectable()
export class AuthService {
  private readonly accessTokenExpiresIn = 900;
  private readonly refreshTokenExpiresIn = 7 * 24 * 60 * 60;

  constructor(
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto) {
    const phone = dto.phone.trim();
    const email = dto.email?.trim().toLowerCase() || null;

    const existingUser = await this.usersService.findByPhone(phone);

    if (existingUser) {
      throw new ConflictException('Phone number is already registered');
    }

    if (email && (await this.usersService.findByEmail(email))) {
      throw new ConflictException('Email address is already registered');
    }

    const role = await this.rolesService.findByName('user');

    if (!role) {
      throw new InternalServerErrorException(
        'Default user role is missing. Run the roles seeder first.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.usersService.create({
      fullName: dto.fullName.trim(),
      phone,
      email,
      passwordHash,
      roleId: role.id,
      role,
    });

    return this.createTokenPair(user);
  }

  async login(dto: LoginDto) {
    const email = dto.email?.trim().toLowerCase();
    const phone = dto.phone?.trim();
    const user = email
      ? await this.usersService.findByEmail(email)
      : phone
        ? await this.usersService.findByPhone(phone)
        : null;

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email/phone number or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('This account is inactive');
    }

    return this.createTokenPair(user);
  }

  async refresh(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken);
    const user = await this.usersService.findById(payload.sub);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const activeTokens = await this.refreshTokensRepository.find({
      where: {
        userId: user.id,
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });

    const matchedTokens: RefreshToken[] = [];

    for (const storedToken of activeTokens) {
      if (await bcrypt.compare(refreshToken, storedToken.tokenHash)) {
        matchedTokens.push(storedToken);
      }
    }

    if (matchedTokens.length === 0) {
      throw new UnauthorizedException('Refresh token is invalid or revoked');
    }

    const revokedAt = new Date();

    for (const matchedToken of matchedTokens) {
      matchedToken.revokedAt = revokedAt;
      await this.refreshTokensRepository.save(matchedToken);
    }

    return this.createTokenPair(user);
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    const payload = await this.verifyRefreshToken(refreshToken);

    if (payload.sub !== userId) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const storedTokens = await this.refreshTokensRepository.find({
      where: { userId },
    });

    const matchedTokens: RefreshToken[] = [];

    for (const storedToken of storedTokens) {
      if (
        !storedToken.revokedAt &&
        (await bcrypt.compare(refreshToken, storedToken.tokenHash))
      ) {
        matchedTokens.push(storedToken);
      }
    }

    const revokedAt = new Date();

    for (const matchedToken of matchedTokens) {
      matchedToken.revokedAt = revokedAt;
      await this.refreshTokensRepository.save(matchedToken);
    }
  }

  async getMe(userId: string) {
    const user = await this.usersService.findById(userId);

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return this.toPublicUser(user);
  }

  private async createTokenPair(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.accessTokenExpiresIn,
    });

    const refreshPayload: RefreshJwtPayload = {
      ...payload,
      jti: randomUUID(),
    };

    const refreshToken = await this.jwtService.signAsync(refreshPayload, {
      secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.refreshTokenExpiresIn,
    });

    const tokenHash = await bcrypt.hash(refreshToken, 12);

    await this.refreshTokensRepository.save(
      this.refreshTokensRepository.create({
        tokenHash,
        userId: user.id,
        expiresAt: new Date(
          Date.now() + this.refreshTokenExpiresIn * 1000,
        ),
      }),
    );

    return {
      user: this.toPublicUser(user),
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTokenExpiresIn,
    };
  }

  private async verifyRefreshToken(
    token: string,
  ): Promise<RefreshJwtPayload> {
    try {
      return await this.jwtService.verifyAsync<RefreshJwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private toPublicUser(user: User) {
    return {
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      email: user.email,
      role: user.role.name,
    };
  }
}
