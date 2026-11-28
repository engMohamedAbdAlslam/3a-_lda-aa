import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBandCompositionAndMemberCount1795902000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "bands"
      ADD COLUMN "member_count" integer,
      ADD COLUMN "band_composition" varchar(20)
    `);

    await queryRunner.query(`
      ALTER TABLE "bands"
      ADD CONSTRAINT "CHK_bands_band_composition"
      CHECK (
        "band_composition" IS NULL
        OR "band_composition" IN ('male', 'female', 'mixed')
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "bands"
      DROP CONSTRAINT "CHK_bands_band_composition",
      DROP COLUMN "band_composition",
      DROP COLUMN "member_count"
    `);
  }
}
