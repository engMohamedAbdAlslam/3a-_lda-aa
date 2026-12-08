import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandBandNameLength1795901000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE bands
      ALTER COLUMN name TYPE varchar(150)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE bands
      ALTER COLUMN name TYPE varchar(100)
    `);
  }
}
