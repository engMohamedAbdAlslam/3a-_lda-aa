import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddReviewsBandCreatedAtIndex1796400000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX "IDX_reviews_band_id_created_at"
      ON "reviews" ("band_id", "created_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_reviews_band_id_created_at";
    `);
  }
}
