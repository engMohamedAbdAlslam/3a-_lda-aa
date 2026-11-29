import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from './entities/role.entity.js';

export interface CreateRoleData {
  name: string;
  description?: string | null;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly rolesRepository: Repository<Role>,
  ) {}

  findByName(name: string): Promise<Role | null> {
    return this.rolesRepository.findOne({ where: { name } });
  }

  findById(id: string): Promise<Role | null> {
    return this.rolesRepository.findOne({ where: { id } });
  }

  async createIfNotExists(data: CreateRoleData): Promise<Role> {
    const existingRole = await this.findByName(data.name);

    if (existingRole) {
      return existingRole;
    }

    const role = this.rolesRepository.create({
      name: data.name,
      description: data.description ?? null,
    });

    return this.rolesRepository.save(role);
  }

  async getPermissionCodes(roleId: string): Promise<string[]> {
    const role = await this.rolesRepository.findOne({
      where: { id: roleId },
      relations: { permissions: true },
    });

    if (!role) {
      return [];
    }

    return role.permissions.map((permission) => permission.code);
  }
}
