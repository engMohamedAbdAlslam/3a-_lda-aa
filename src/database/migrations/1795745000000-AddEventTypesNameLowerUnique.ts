import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEventTypesNameLowerUnique1795745000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_event_types_name_lower"
      ON "event_types" (LOWER("name"));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_event_types_name_lower";`);
  }
}
