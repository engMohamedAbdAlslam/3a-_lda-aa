import type { EntityManager } from 'typeorm';
import { Band } from '../../bands/entities/band.entity.js';

const BANDS = [
  {
    name: 'Shami',
    bandType: 'shami',
    description: 'Shami music and culture',
  },
  {
    name: 'K-Pop',
    bandType: 'kpop',
    description: 'Korean pop music and culture',
  },
  {
    name: 'Turkish',
    bandType: 'turkish',
    description: 'Turkish music and culture',
  },
  {
    name: 'Indian',
    bandType: 'indian',
    description: 'Indian music and culture',
  },
  {
    name: 'Circassian',
    bandType: 'circassian',
    description: 'Circassian music and culture',
  },
] as const;

export async function seedBands(manager: EntityManager): Promise<Band[]> {
  const repository = manager.getRepository(Band);
  const result: Band[] = [];

  for (const data of BANDS) {
    let band = await repository.findOne({
      where: { name: data.name },
    });

    if (!band) {
      band = repository.create(data);
      band = await repository.save(band);
    }

    result.push(band);
  }

  return result;
}
