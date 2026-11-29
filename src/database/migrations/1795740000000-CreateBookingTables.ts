import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBookingTables1795740000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    await queryRunner.query(`
      CREATE TABLE "event_types" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_event_types_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_event_types_name" UNIQUE ("name")
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "booking_statuses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(30) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_booking_statuses_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_booking_statuses_name" UNIQUE ("name")
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "bookings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "band_id" uuid NOT NULL,
        "package_id" uuid,
        "event_type_id" uuid NOT NULL,
        "status_id" uuid NOT NULL,
        "booking_type" varchar(20) NOT NULL,
        "event_date" date NOT NULL,
        "start_time" time NOT NULL,
        "end_time" time NOT NULL,
        "guest_count" int NOT NULL,
        "duration_minutes" int NOT NULL,
        "venue_type" varchar(50) NOT NULL,
        "venue_address" text NOT NULL,
        "total_price" decimal(12,2) NOT NULL DEFAULT 0,
        "deposit_amount" decimal(12,2) NOT NULL DEFAULT 0,
        "special_request" text,
        "extra_song_request" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_bookings_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_bookings_user"
          FOREIGN KEY ("user_id") REFERENCES "users"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "FK_bookings_event_type"
          FOREIGN KEY ("event_type_id") REFERENCES "event_types"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "FK_bookings_status"
          FOREIGN KEY ("status_id") REFERENCES "booking_statuses"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "CHK_bookings_booking_type"
          CHECK ("booking_type" IN ('package', 'custom')),
        CONSTRAINT "CHK_bookings_guest_count" CHECK ("guest_count" > 0),
        CONSTRAINT "CHK_bookings_duration_minutes" CHECK ("duration_minutes" > 0),
        CONSTRAINT "CHK_bookings_total_price" CHECK ("total_price" >= 0),
        CONSTRAINT "CHK_bookings_deposit_amount"
          CHECK ("deposit_amount" >= 0 AND "deposit_amount" <= "total_price")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_user_id"
      ON "bookings" ("user_id");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_band_id_event_date"
      ON "bookings" ("band_id", "event_date");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_status_id"
      ON "bookings" ("status_id");
    `);

    await queryRunner.query(`
      CREATE TABLE "booking_songs" (
        "booking_id" uuid NOT NULL,
        "song_id" uuid NOT NULL,
        CONSTRAINT "PK_booking_songs" PRIMARY KEY ("booking_id", "song_id"),
        CONSTRAINT "FK_booking_songs_booking"
          FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")
          ON DELETE CASCADE
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "booking_addons" (
        "booking_id" uuid NOT NULL,
        "addon_id" uuid NOT NULL,
        "quantity" int NOT NULL,
        "unit_price" decimal(12,2) NOT NULL,
        CONSTRAINT "PK_booking_addons" PRIMARY KEY ("booking_id", "addon_id"),
        CONSTRAINT "FK_booking_addons_booking"
          FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")
          ON DELETE CASCADE,
        CONSTRAINT "CHK_booking_addons_quantity" CHECK ("quantity" > 0)
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "payments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "booking_id" uuid NOT NULL,
        "amount" decimal(12,2) NOT NULL,
        "payment_type" varchar(20) NOT NULL,
        "status" varchar(30) NOT NULL,
        "provider_reference" varchar(255),
        "paid_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payments_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_payments_booking"
          FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")
          ON DELETE CASCADE,
        CONSTRAINT "CHK_payments_amount" CHECK ("amount" > 0),
        CONSTRAINT "CHK_payments_payment_type"
          CHECK ("payment_type" IN ('deposit', 'full')),
        CONSTRAINT "CHK_payments_status"
          CHECK ("status" IN ('pending', 'paid', 'failed'))
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_payments_booking_id"
      ON "payments" ("booking_id");
    `);

    await queryRunner.query(`
      CREATE TABLE "reviews" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "band_id" uuid NOT NULL,
        "booking_id" uuid NOT NULL,
        "rating" int NOT NULL,
        "comment" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reviews_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reviews_user"
          FOREIGN KEY ("user_id") REFERENCES "users"("id")
          ON DELETE RESTRICT,
        CONSTRAINT "FK_reviews_booking"
          FOREIGN KEY ("booking_id") REFERENCES "bookings"("id")
          ON DELETE CASCADE,
        CONSTRAINT "UQ_reviews_booking_id" UNIQUE ("booking_id"),
        CONSTRAINT "CHK_reviews_rating" CHECK ("rating" BETWEEN 1 AND 5)
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "reviews";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "payments";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "booking_addons";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "booking_songs";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "bookings";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "booking_statuses";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "event_types";`);
  }
}