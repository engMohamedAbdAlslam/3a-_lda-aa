import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RelateSongsToPerformanceTypes1795904000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Songs remain related directly to bands.
    // This preserves the contract used by bookings.
    await queryRunner.query(`
      ALTER TABLE "songs"
      ALTER COLUMN "band_id" SET NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // No schema change to reverse.
  }
}
