
import 'reflect-metadata';
import { DataSource } from 'typeorm';

import { Permission } from './permissions/entities/permission.entity.js';
import { Role } from './roles/entities/role.entity.js';
import { User } from './users/entities/user.entity.js';
import { RefreshToken } from './auth/entities/refresh-token.entity.js';

export default new DataSource({
  type: 'postgres',

  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),

  username:
    process.env.DB_USER ??
    process.env.DB_USERNAME ??
    'postgres',

  password: process.env.DB_PASSWORD ?? '',

  database:
    process.env.DB_NAME ??
    process.env.DB_DATABASE ??
    'oradah_db',

  entities: [User, RefreshToken, Role, Permission],

  migrations: ['dist/database/migrations/*.js'],

  synchronize: false,
});
