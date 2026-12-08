import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBandsAssetsAndSongs1795824000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "assets" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "media_url" text NOT NULL,
        "storage_public_id" varchar(255),
        "mime_type" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_assets_id" PRIMARY KEY ("id")
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "bands" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" varchar(100) NOT NULL,
        "description" text,
        "band_type" varchar(50) NOT NULL,
        "image_asset_id" uuid,
        "video_url" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_bands_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_bands_name" UNIQUE ("name"),
        CONSTRAINT "UQ_bands_image_asset_id" UNIQUE ("image_asset_id"),
        CONSTRAINT "FK_bands_image_asset"
          FOREIGN KEY ("image_asset_id")
          REFERENCES "assets"("id")
          ON DELETE SET NULL ON UPDATE CASCADE
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "songs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "band_id" uuid NOT NULL,
        "title" varchar(200) NOT NULL,
        "user_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_songs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_songs_band"
          FOREIGN KEY ("band_id")
          REFERENCES "bands"("id")
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_songs_user"
          FOREIGN KEY ("user_id")
          REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_songs_band_id" ON "songs" ("band_id");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_songs_user_id" ON "songs" ("user_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_songs_user_id";`);
    await queryRunner.query(`DROP INDEX "IDX_songs_band_id";`);
    await queryRunner.query(`DROP TABLE "songs";`);
    await queryRunner.query(`DROP TABLE "bands";`);
    await queryRunner.query(`DROP TABLE "assets";`);
  }
}
