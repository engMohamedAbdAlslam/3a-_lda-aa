import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { EntityManager } from 'typeorm';
import type { TestContext } from 'vitest';
import { AppModule } from '../src/app.module.js';

/**
 * Favorites database integration tests against the real PostgreSQL database.
 *
 * Every test runs inside a transaction that is always rolled back, so the
 * shared database is left untouched. The suite is skipped when the
 * user_favorite_bands table is missing: the migration is intentionally not
 * applied by the tests.
 */
describe('Favorites database constraints (real PostgreSQL)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tableExists = false;
  let userRoleId: string | null = null;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);

    const [table]: Array<{ name: string | null }> = await dataSource.query(
      "SELECT to_regclass('public.user_favorite_bands') AS name",
    );
    tableExists = table.name !== null;

    if (!tableExists) {
      console.warn(
        '[favorites] public.user_favorite_bands is missing. ' +
          'Skipping the database integration tests without applying any migration.',
      );
      return;
    }

    const [role]: Array<{ id: string }> = await dataSource.query(
      "SELECT id FROM roles WHERE name = 'user' LIMIT 1",
    );
    userRoleId = role?.id ?? null;

    if (!userRoleId) {
      console.warn(
        '[favorites] No "user" role row was found. ' +
          'Skipping the database integration tests.',
      );
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  function skipWithoutTable(context: TestContext): boolean {
    if (tableExists && userRoleId) {
      return false;
    }

    context.skip();
    return true;
  }

  async function withRollback<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      return await work(queryRunner.manager);
    } finally {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
    }
  }

  async function createUser(manager: EntityManager): Promise<string> {
    const [row]: Array<{ id: string }> = await manager.query(
      `INSERT INTO users (full_name, phone, password_hash, role_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [
        'Favorites E2E User',
        `favorites-e2e-${randomUUID().slice(0, 12)}`,
        'not-a-real-hash',
        userRoleId,
      ],
    );

    return row.id;
  }

  async function createBand(manager: EntityManager): Promise<string> {
    const [row]: Array<{ id: string }> = await manager.query(
      `INSERT INTO bands (name, band_type)
       VALUES ($1, 'Traditional')
       RETURNING id`,
      [`Favorites E2E Band ${randomUUID()}`],
    );

    return row.id;
  }

  function insertFavorite(
    manager: EntityManager,
    userId: string,
    bandId: string,
  ): Promise<unknown> {
    return manager.query(
      `INSERT INTO user_favorite_bands (user_id, band_id)
       VALUES ($1, $2)`,
      [userId, bandId],
    );
  }

  async function countFavorites(
    manager: EntityManager,
    column: 'user_id' | 'band_id',
    value: string,
  ): Promise<number> {
    const [row]: Array<{ count: number }> = await manager.query(
      `SELECT count(*)::int AS count
       FROM user_favorite_bands
       WHERE ${column} = $1`,
      [value],
    );

    return row.count;
  }

  it('stores a favorite row for a user and a band', async (context) => {
    if (skipWithoutTable(context)) return;

    await withRollback(async (manager) => {
      const userId = await createUser(manager);
      const bandId = await createBand(manager);

      await insertFavorite(manager, userId, bandId);

      await expect(countFavorites(manager, 'user_id', userId)).resolves.toBe(1);
      await expect(countFavorites(manager, 'band_id', bandId)).resolves.toBe(1);
    });
  });

  it('rejects the same (user_id, band_id) pair twice', async (context) => {
    if (skipWithoutTable(context)) return;

    await withRollback(async (manager) => {
      const userId = await createUser(manager);
      const bandId = await createBand(manager);

      await insertFavorite(manager, userId, bandId);

      await expect(insertFavorite(manager, userId, bandId)).rejects.toMatchObject(
        {
          code: '23505',
          constraint: 'PK_user_favorite_bands',
        },
      );
    });
  });

  it('allows the same band to be favorited by different users', async (context) => {
    if (skipWithoutTable(context)) return;

    await withRollback(async (manager) => {
      const firstUserId = await createUser(manager);
      const secondUserId = await createUser(manager);
      const bandId = await createBand(manager);

      await insertFavorite(manager, firstUserId, bandId);
      await insertFavorite(manager, secondUserId, bandId);

      await expect(countFavorites(manager, 'band_id', bandId)).resolves.toBe(2);
    });
  });

  it('deletes the favorites of a deleted user', async (context) => {
    if (skipWithoutTable(context)) return;

    await withRollback(async (manager) => {
      const userId = await createUser(manager);
      const bandId = await createBand(manager);

      await insertFavorite(manager, userId, bandId);
      await manager.query('DELETE FROM users WHERE id = $1', [userId]);

      await expect(countFavorites(manager, 'user_id', userId)).resolves.toBe(0);
    });
  });

  it('deletes the favorites of a deleted band', async (context) => {
    if (skipWithoutTable(context)) return;

    await withRollback(async (manager) => {
      const userId = await createUser(manager);
      const bandId = await createBand(manager);

      await insertFavorite(manager, userId, bandId);
      await manager.query('DELETE FROM bands WHERE id = $1', [bandId]);

      await expect(countFavorites(manager, 'band_id', bandId)).resolves.toBe(0);
    });
  });
});
