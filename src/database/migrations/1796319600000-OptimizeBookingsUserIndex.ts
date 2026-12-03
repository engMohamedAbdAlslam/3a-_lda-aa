import { MigrationInterface, QueryRunner } from 'typeorm';

export class OptimizeBookingsUserIndex1796319600000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_bookings_user_id";
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_user_id_created_at"
      ON "bookings" ("user_id", "created_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_bookings_user_id_created_at";
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_user_id"
      ON "bookings" ("user_id");
    `);
  }
}
