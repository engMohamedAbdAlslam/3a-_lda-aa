import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRolesAndPermissions1795737600000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "roles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(50) NOT NULL,
        "description" varchar(255),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_roles_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_roles_name" UNIQUE ("name")
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "permissions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(100) NOT NULL,
        "code" varchar(100) NOT NULL,
        "description" varchar(255),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_permissions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_permissions_code" UNIQUE ("code")
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "role_permissions" (
        "role_id" uuid NOT NULL,
        "permission_id" uuid NOT NULL,
        CONSTRAINT "PK_role_permissions" PRIMARY KEY ("role_id", "permission_id"),
        CONSTRAINT "FK_role_permissions_role"
          FOREIGN KEY ("role_id")
          REFERENCES "roles"("id")
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_role_permissions_permission"
          FOREIGN KEY ("permission_id")
          REFERENCES "permissions"("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_role_permissions_permission_id"
      ON "role_permissions" ("permission_id");
    `);

    await queryRunner.query(`
      INSERT INTO "roles" ("name", "description") VALUES
        ('admin', 'Administrator role'),
        ('user', 'Default user role');
    `);

    const unknownRoles = (await queryRunner.query(`
      SELECT DISTINCT "role" FROM "users"
      WHERE "role" IS NOT NULL AND "role" NOT IN ('admin', 'user');
    `)) as Array<{ role: string }>;

    if (unknownRoles.length > 0) {
      const values = unknownRoles.map((row) => row.role).join(', ');
      throw new Error(
        `Cannot migrate users with unrecognized roles: ${values}. ` +
          'Map these values to "admin" or "user" before running this migration.',
      );
    }

    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN "role_id" uuid;`);

    await queryRunner.query(`
      UPDATE "users" u
      SET "role_id" = r."id"
      FROM "roles" r
      WHERE r."name" = u."role";
    `);

    const unmappedUsers = (await queryRunner.query(`
      SELECT COUNT(*)::int AS "count" FROM "users" WHERE "role_id" IS NULL;
    `)) as Array<{ count: number }>;

    if (Number(unmappedUsers[0]?.count ?? 0) > 0) {
      throw new Error(
        'Some users could not be assigned a role. No column was dropped; ' +
          'fix the data before running this migration again.',
      );
    }

    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "role_id" SET NOT NULL;`,
    );

    await queryRunner.query(`
      CREATE INDEX "IDX_users_role_id" ON "users" ("role_id");
    `);

    await queryRunner.query(`
      ALTER TABLE "users" ADD CONSTRAINT "FK_users_role"
        FOREIGN KEY ("role_id")
        REFERENCES "roles"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE;
    `);

    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "role";`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "role" varchar(20) NOT NULL DEFAULT 'user';
    `);

    await queryRunner.query(`
      UPDATE "users" u
      SET "role" = r."name"
      FROM "roles" r
      WHERE r."id" = u."role_id";
    `);

    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "FK_users_role";`,
    );
    await queryRunner.query(`DROP INDEX "IDX_users_role_id";`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "role_id";`);

    await queryRunner.query(`DROP TABLE "role_permissions";`);
    await queryRunner.query(`DROP TABLE "permissions";`);
    await queryRunner.query(`DROP TABLE "roles";`);
  }
}
