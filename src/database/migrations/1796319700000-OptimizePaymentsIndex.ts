import { MigrationInterface, QueryRunner } from 'typeorm';

export class OptimizePaymentsIndex1796319700000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_payments_booking_id";
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_payments_booking_id_created_at"
      ON "payments" ("booking_id", "created_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_payments_booking_id_created_at";
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_payments_booking_id"
      ON "payments" ("booking_id");
    `);
  }
}
