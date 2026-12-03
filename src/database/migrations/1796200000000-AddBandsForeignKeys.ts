import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * هجرة معلّقة (disabled) حتى الاندماج مع عمل الشريك على جداول Bands.
 * تُنشئ المفاتيح الخارجية نحو bands و band_packages و songs و addons.
 * لا تُشغَّل هذه الهجرة الآن؛ تُنقل إلى src/database/migrations/ عند الدمج.
 *
 * الأعمدة band_id و package_id و song_id و addon_id موجودة بالفعل في جداول
 * bookings و booking_songs و booking_addons و reviews من دون FOREIGN KEY.
 */
export class AddBandsForeignKeys1795750000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // await queryRunner.query(`
    //   ALTER TABLE "bookings"
    //     ADD CONSTRAINT "FK_bookings_band"
    //     FOREIGN KEY ("band_id") REFERENCES "bands"("id")
    //     ON DELETE RESTRICT;
    // `);

    // await queryRunner.query(`
    //   ALTER TABLE "bookings"
    //     ADD CONSTRAINT "FK_bookings_package"
    //     FOREIGN KEY ("package_id") REFERENCES "band_packages"("id")
    //     ON DELETE RESTRICT;
    // `);

    // await queryRunner.query(`
    //   ALTER TABLE "booking_songs"
    //     ADD CONSTRAINT "FK_booking_songs_song"
    //     FOREIGN KEY ("song_id") REFERENCES "songs"("id")
    //     ON DELETE RESTRICT;
    // `);

    // await queryRunner.query(`
    //   ALTER TABLE "booking_addons"
    //     ADD CONSTRAINT "FK_booking_addons_addon"
    //     FOREIGN KEY ("addon_id") REFERENCES "addons"("id")
    //     ON DELETE RESTRICT;
    // `);

    // await queryRunner.query(`
    //   ALTER TABLE "reviews"
    //     ADD CONSTRAINT "FK_reviews_band"
    //     FOREIGN KEY ("band_id") REFERENCES "bands"("id")
    //     ON DELETE RESTRICT;
    // `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // لا شيء لإلغاء لأن المفاتيح معطلة حالياً
  }
}
