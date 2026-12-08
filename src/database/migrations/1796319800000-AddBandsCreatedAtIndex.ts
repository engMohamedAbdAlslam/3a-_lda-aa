import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBandsCreatedAtIndex1796319800000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX "IDX_bands_created_at"
      ON "bands" ("created_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_bands_created_at";
    `);
  }
}
