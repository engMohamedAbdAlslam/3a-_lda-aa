import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  ILike,
  FindOptionsWhere,
} from 'typeorm';

import { User } from './entities/user.entity.js';
import { RolesService } from '../roles/roles.service.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto.js';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';

@Injectable()
export class AdminUsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly rolesService: RolesService,
  ) {}

  private toResponseDto(user: User): UserResponseDto {
    return new UserResponseDto({
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role?.name ?? '',
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  }

  async findAll(
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<UserResponseDto>> {
    const {
      page = 1,
      limit = 20,
      search,
      role,
      isActive,
    } = query;

    const baseWhere: FindOptionsWhere<User> = {};

    if (role) {
      const roleEntity = await this.rolesService.findByName(role);

      if (!roleEntity) {
        throw new BadRequestException(`Role "${role}" does not exist`);
      }

      baseWhere.roleId = roleEntity.id;
    }

    if (isActive !== undefined) {
      baseWhere.isActive = isActive;
    }

    let where: FindOptionsWhere<User> | FindOptionsWhere<User>[] =
      baseWhere;

    if (search?.trim()) {
      const escapedSearch = search
        .trim()
        .replace(/[\\%_]/g, '\\$&');

      const likePattern = `%${escapedSearch}%`;

      // TypeORM treats an array of where objects as OR conditions.
      where = [
        {
          ...baseWhere,
          fullName: ILike(likePattern),
        },
        {
          ...baseWhere,
          phone: ILike(likePattern),
        },
      ];
    }

    const [users, total] = await this.usersRepository.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
      relations: { role: true },
    });

    return {
      items: users.map((user) => this.toResponseDto(user)),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string): Promise<UserResponseDto> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { role: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toResponseDto(user);
  }

  async updateStatus(
    id: string,
    isActive: boolean,
    adminUserId: string,
  ): Promise<UserResponseDto> {
    if (id === adminUserId) {
      throw new ForbiddenException(
        'You cannot deactivate your own account',
      );
    }

    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.isActive = isActive;
    user.updatedAt = new Date();

    await this.usersRepository.save(user);

    return this.findOne(id);
  }

  async updateRole(
    id: string,
    roleName: string,
    adminUserId: string,
  ): Promise<UserResponseDto> {
    if (id === adminUserId) {
      throw new ForbiddenException(
        'You cannot change your own role',
      );
    }

    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { role: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const role = await this.rolesService.findByName(roleName);

    if (!role) {
      throw new BadRequestException(
        `Role "${roleName}" does not exist`,
      );
    }

    user.roleId = role.id;
    user.role = role;
    user.updatedAt = new Date();

    await this.usersRepository.save(user);

    return this.findOne(id);
  }
}
