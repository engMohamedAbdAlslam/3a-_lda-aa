import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmailToUsers1796319900000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "email" varchar(255);
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_users_email_lower"
      ON "users" (LOWER("email"))
      WHERE "email" IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "IDX_users_email_lower";
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN "email";
    `);
  }
}
