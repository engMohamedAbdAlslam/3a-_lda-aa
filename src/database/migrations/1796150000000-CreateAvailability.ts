import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAvailability1796150000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    await queryRunner.query(`
      CREATE TABLE "availability" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "band_id" uuid NOT NULL,
        "starts_at" timestamptz NOT NULL,
        "ends_at" timestamptz NOT NULL,
        "booking_id" uuid,
        CONSTRAINT "PK_availability_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_availability_booking_id" UNIQUE ("booking_id"),
        CONSTRAINT "FK_availability_band"
          FOREIGN KEY ("band_id") REFERENCES "bands"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "FK_availability_booking"
          FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")
          ON DELETE CASCADE,
        CONSTRAINT "CHK_availability_time_range" CHECK ("ends_at" > "starts_at")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_availability_band_id_starts_at_ends_at"
      ON "availability" ("band_id", "starts_at", "ends_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "availability";`);
  }
}
