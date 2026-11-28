import type { EntityManager } from 'typeorm';
import { EventType } from '../../event-types/entities/event-type.entity.js';

export const EVENT_TYPE_SEED_NAMES = [
  'Wedding',
  'Birthday',
  'Corporate Event',
  'Graduation',
] as const;

export async function seedEventTypes(
  manager: EntityManager,
): Promise<EventType[]> {
  const repository = manager.getRepository(EventType);
  const eventTypes: EventType[] = [];

  for (const name of EVENT_TYPE_SEED_NAMES) {
    let eventType = await repository.findOne({ where: { name } });

    if (!eventType) {
      eventType = await repository.save(
        repository.create({ name }),
      );
    }

    eventTypes.push(eventType);
  }

  return eventTypes;
}
