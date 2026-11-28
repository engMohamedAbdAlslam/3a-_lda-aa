import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPerformanceTypeDescription1795903000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "performance_types"
      ADD COLUMN "description" text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "performance_types"
      DROP COLUMN "description"
    `);
  }
}
