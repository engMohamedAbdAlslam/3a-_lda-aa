import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEventCustomizationCatalog1796100000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "themes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_themes_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_themes_name" UNIQUE ("name")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "event_styles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "theme_id" uuid NOT NULL,
        "name" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_event_styles_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_event_styles_theme"
          FOREIGN KEY ("theme_id") REFERENCES "themes"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_event_styles_theme_name" UNIQUE ("theme_id", "name")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "event_performances" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "style_id" uuid NOT NULL,
        "name" varchar(150) NOT NULL,
        "duration_minutes" integer NOT NULL,
        "default_performers_count" integer NOT NULL,
        "estimated_price" numeric(12,2),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_event_performances_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_event_performances_style"
          FOREIGN KEY ("style_id") REFERENCES "event_styles"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_event_performances_style_name" UNIQUE ("style_id", "name"),
        CONSTRAINT "CHK_event_performances_duration" CHECK ("duration_minutes" > 0),
        CONSTRAINT "CHK_event_performances_performers" CHECK ("default_performers_count" > 0),
        CONSTRAINT "CHK_event_performances_price"
          CHECK ("estimated_price" IS NULL OR "estimated_price" >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_event_styles_theme_id"
      ON "event_styles" ("theme_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_event_performances_style_id"
      ON "event_performances" ("style_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "event_performances"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "event_styles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "themes"`);
  }
}
