import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Enables the Bands foreign keys now that bands, band_packages, songs and addons exist.
 * These constraints were previously kept disabled under migrations-pending.
 * The referenced columns are bookings.band_id, bookings.package_id,
 * booking_songs.song_id, booking_addons.addon_id and reviews.band_id.
 */
export class AddBandsForeignKeys1796200000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "bookings"
        ADD CONSTRAINT "FK_bookings_band"
        FOREIGN KEY ("band_id") REFERENCES "bands"("id")
        ON DELETE RESTRICT;
    `);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        ADD CONSTRAINT "FK_bookings_package"
        FOREIGN KEY ("package_id") REFERENCES "band_packages"("id")
        ON DELETE RESTRICT;
    `);

    await queryRunner.query(`
      ALTER TABLE "booking_songs"
        ADD CONSTRAINT "FK_booking_songs_song"
        FOREIGN KEY ("song_id") REFERENCES "songs"("id")
        ON DELETE RESTRICT;
    `);

    await queryRunner.query(`
      ALTER TABLE "booking_addons"
        ADD CONSTRAINT "FK_booking_addons_addon"
        FOREIGN KEY ("addon_id") REFERENCES "addons"("id")
        ON DELETE RESTRICT;
    `);

    await queryRunner.query(`
      ALTER TABLE "reviews"
        ADD CONSTRAINT "FK_reviews_band"
        FOREIGN KEY ("band_id") REFERENCES "bands"("id")
        ON DELETE RESTRICT;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "reviews"
        DROP CONSTRAINT "FK_reviews_band";
    `);

    await queryRunner.query(`
      ALTER TABLE "booking_addons"
        DROP CONSTRAINT "FK_booking_addons_addon";
    `);

    await queryRunner.query(`
      ALTER TABLE "booking_songs"
        DROP CONSTRAINT "FK_booking_songs_song";
    `);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        DROP CONSTRAINT "FK_bookings_package";
    `);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        DROP CONSTRAINT "FK_bookings_band";
    `);
  }
}
