import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBandPackagesAddonsAndProperties1796000000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "bands"
      ADD COLUMN IF NOT EXISTS "properties" jsonb NOT NULL DEFAULT '{}'::jsonb
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "band_packages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "band_id" uuid NOT NULL,
        "name" varchar(150) NOT NULL,
        "description" text,
        "price" numeric(12,2) NOT NULL,
        "duration_minutes" integer NOT NULL,
        "included_songs_count" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_band_packages_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_band_packages_band"
          FOREIGN KEY ("band_id") REFERENCES "bands"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_band_packages_price" CHECK ("price" >= 0),
        CONSTRAINT "CHK_band_packages_duration" CHECK ("duration_minutes" > 0),
        CONSTRAINT "CHK_band_packages_songs" CHECK ("included_songs_count" >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_band_packages_band_id"
      ON "band_packages" ("band_id")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "addons" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "band_id" uuid NOT NULL,
        "name" varchar(150) NOT NULL,
        "description" text,
        "price" numeric(12,2) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_addons_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_addons_band"
          FOREIGN KEY ("band_id") REFERENCES "bands"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_addons_price" CHECK ("price" >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_addons_band_id"
      ON "addons" ("band_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_songs_band_id"
      ON "songs" ("band_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "addons"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "band_packages"`);

    await queryRunner.query(`
      ALTER TABLE "bands"
      DROP COLUMN IF EXISTS "properties"
    `);
  }
}
