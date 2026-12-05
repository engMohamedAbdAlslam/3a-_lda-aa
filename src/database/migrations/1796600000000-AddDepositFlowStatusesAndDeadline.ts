import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds the two statuses required by the deposit flow and the per-booking
 * deposit deadline. Statuses are rows in booking_statuses, so this migration
 * inserts them with ON CONFLICT DO NOTHING to stay compatible with installs
 * where the booking statuses seeder already ran first.
 */
export class AddDepositFlowStatusesAndDeadline1796600000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "booking_statuses" ("name")
      VALUES ('awaiting_deposit'), ('expired')
      ON CONFLICT ("name") DO NOTHING;
    `);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        ADD COLUMN "deposit_due_at" timestamptz;
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_status_id_deposit_due_at"
      ON "bookings" ("status_id", "deposit_due_at");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_status_id_event_date"
      ON "bookings" ("status_id", "event_date");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_bookings_status_id_event_date";
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_bookings_status_id_deposit_due_at";
    `);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        DROP COLUMN IF EXISTS "deposit_due_at";
    `);

    // Keep the migration reversible even when bookings still reference one of
    // these statuses: deleting a referenced status would violate
    // FK_bookings_status (ON DELETE RESTRICT).
    await queryRunner.query(`
      DELETE FROM "booking_statuses" AS status
      WHERE status."name" IN ('awaiting_deposit', 'expired')
        AND NOT EXISTS (
          SELECT 1
          FROM "bookings" AS booking
          WHERE booking."status_id" = status."id"
        );
    `);
  }
}
