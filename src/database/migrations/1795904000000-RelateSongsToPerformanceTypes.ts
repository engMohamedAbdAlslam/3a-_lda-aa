import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RelateSongsToPerformanceTypes1795904000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "songs"`);

    await queryRunner.query(`
      ALTER TABLE "songs"
      DROP CONSTRAINT "FK_songs_band"
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_songs_band_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      DROP COLUMN "band_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      ADD COLUMN "performance_type_id" uuid NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      ADD CONSTRAINT "FK_songs_performance_type"
      FOREIGN KEY ("performance_type_id")
      REFERENCES "performance_types"("id")
      ON DELETE CASCADE
      ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_songs_performance_type_id"
      ON "songs" ("performance_type_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_songs_performance_type_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      DROP CONSTRAINT "FK_songs_performance_type"
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      DROP COLUMN "performance_type_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      ADD COLUMN "band_id" uuid
    `);

    await queryRunner.query(`
      ALTER TABLE "songs"
      ADD CONSTRAINT "FK_songs_band"
      FOREIGN KEY ("band_id")
      REFERENCES "bands"("id")
      ON DELETE CASCADE
      ON UPDATE CASCADE
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_songs_band_id"
      ON "songs" ("band_id")
    `);
  }
}
