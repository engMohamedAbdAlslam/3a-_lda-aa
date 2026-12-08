import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserFavoriteBands1796500000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "user_favorite_bands" (
        "user_id" uuid NOT NULL,
        "band_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_favorite_bands" PRIMARY KEY ("user_id", "band_id"),
        CONSTRAINT "FK_user_favorite_bands_user"
          FOREIGN KEY ("user_id") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_user_favorite_bands_band"
          FOREIGN KEY ("band_id") REFERENCES "bands"("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_favorite_bands_band_id"
      ON "user_favorite_bands" ("band_id");
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_favorite_bands_user_id_created_at"
      ON "user_favorite_bands" ("user_id", "created_at");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "user_favorite_bands";`);
  }
}
