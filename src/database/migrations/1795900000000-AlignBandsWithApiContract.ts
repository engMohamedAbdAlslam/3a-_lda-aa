import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AlignBandsWithApiContract1795900000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE genres (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        name varchar(100) NOT NULL UNIQUE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE categories (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        name varchar(100) NOT NULL UNIQUE
      )
    `);

    await queryRunner.query(`
      ALTER TABLE bands
      ADD COLUMN base_price numeric(10, 2) NOT NULL DEFAULT 0,
      ADD COLUMN genre_id uuid,
      ADD COLUMN category_id uuid
    `);

    await queryRunner.query(`
      ALTER TABLE bands
      ADD CONSTRAINT FK_bands_genre
      FOREIGN KEY (genre_id) REFERENCES genres(id) ON DELETE SET NULL
    `);

    await queryRunner.query(`
      ALTER TABLE bands
      ADD CONSTRAINT FK_bands_category
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    `);

    await queryRunner.query(`
      CREATE TABLE band_media (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        band_id uuid NOT NULL,
        media_url text NOT NULL,
        media_type varchar(10) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT FK_band_media_band
          FOREIGN KEY (band_id) REFERENCES bands(id) ON DELETE CASCADE,
        CONSTRAINT CHK_band_media_type
          CHECK (media_type IN ('image', 'video'))
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IDX_band_media_band_id ON band_media(band_id)
    `);

    await queryRunner.query(`
      INSERT INTO band_media (band_id, media_url, media_type)
      SELECT id, video_url, 'video'
      FROM bands
      WHERE video_url IS NOT NULL AND video_url <> ''
    `);

    await queryRunner.query(`
      CREATE TABLE band_contacts (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        band_id uuid NOT NULL,
        contact_type varchar(50) NOT NULL,
        contact_value varchar(255) NOT NULL,
        CONSTRAINT FK_band_contacts_band
          FOREIGN KEY (band_id) REFERENCES bands(id) ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE performance_types (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        name varchar(100) NOT NULL UNIQUE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE band_performance_types (
        band_id uuid NOT NULL,
        performance_type_id uuid NOT NULL,
        PRIMARY KEY (band_id, performance_type_id),
        CONSTRAINT FK_band_performance_types_band
          FOREIGN KEY (band_id) REFERENCES bands(id) ON DELETE CASCADE,
        CONSTRAINT FK_band_performance_types_type
          FOREIGN KEY (performance_type_id)
          REFERENCES performance_types(id) ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      ALTER TABLE bands
      DROP COLUMN image_asset_id,
      DROP COLUMN video_url
    `);

    await queryRunner.query(`DROP TABLE assets`);

    await queryRunner.query(`
      ALTER TABLE songs DROP COLUMN user_id
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE songs ADD COLUMN user_id uuid
    `);

    await queryRunner.query(`
      CREATE TABLE assets (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        media_url text NOT NULL,
        storage_public_id varchar(255),
        mime_type varchar(100) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      ALTER TABLE bands
      ADD COLUMN image_asset_id uuid,
      ADD COLUMN video_url text
    `);

    await queryRunner.query(`DROP TABLE band_performance_types`);
    await queryRunner.query(`DROP TABLE performance_types`);
    await queryRunner.query(`DROP TABLE band_contacts`);
    await queryRunner.query(`DROP INDEX IDX_band_media_band_id`);
    await queryRunner.query(`DROP TABLE band_media`);

    await queryRunner.query(`
      ALTER TABLE bands
      DROP CONSTRAINT FK_bands_category,
      DROP CONSTRAINT FK_bands_genre,
      DROP COLUMN category_id,
      DROP COLUMN genre_id,
      DROP COLUMN base_price
    `);

    await queryRunner.query(`DROP TABLE categories`);
    await queryRunner.query(`DROP TABLE genres`);
  }
}
