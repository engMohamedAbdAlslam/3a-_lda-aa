import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Permission } from './entities/permission.entity.js';

export interface CreatePermissionData {
  name: string;
  code: string;
  description?: string | null;
}

@Injectable()
export class PermissionsService {
  constructor(
    @InjectRepository(Permission)
    private readonly permissionsRepository: Repository<Permission>,
  ) {}

  findByCode(code: string): Promise<Permission | null> {
    return this.permissionsRepository.findOne({ where: { code } });
  }

  findById(id: string): Promise<Permission | null> {
    return this.permissionsRepository.findOne({ where: { id } });
  }

  findAll(): Promise<Permission[]> {
    return this.permissionsRepository.find({ order: { code: 'ASC' } });
  }

  async createIfNotExists(data: CreatePermissionData): Promise<Permission> {
    const existingPermission = await this.findByCode(data.code);

    if (existingPermission) {
      return existingPermission;
    }

    const permission = this.permissionsRepository.create({
      name: data.name,
      code: data.code,
      description: data.description ?? null,
    });

    return this.permissionsRepository.save(permission);
  }
}
