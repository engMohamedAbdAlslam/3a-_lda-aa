import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { EventTypesController } from './event-types.controller.js';
import { EventTypesService } from './event-types.service.js';
import { CreateEventTypeDto } from './dto/create-event-type.dto.js';
import { UpdateEventTypeDto } from './dto/update-event-type.dto.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';

describe('EventTypesController', () => {
  let controller: EventTypesController;

  const service = {
    findAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EventTypesController],
      providers: [{ provide: EventTypesService, useValue: service }],
    })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(EventTypesController);
  });

  describe('GET /event-types', () => {
    it('returns all event types ordered by name', async () => {
      const types = [{ id: 'et-1', name: 'Birthday' }, { id: 'et-2', name: 'Wedding' }];
      service.findAll.mockResolvedValue(types);

      const result = await controller.findAll({ id: 'u1', phone: '0999', role: 'user' } as any);

      expect(result).toEqual(types);
      expect(service.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /event-types', () => {
    it('creates a new event type', async () => {
      const dto: CreateEventTypeDto = { name: 'Concert' };
      service.create.mockResolvedValue({ id: 'et-1', name: 'Concert' });

      const result = await controller.create(dto);

      expect(result).toEqual({ id: 'et-1', name: 'Concert' });
      expect(service.create).toHaveBeenCalledWith(dto);
    });

    it('throws ConflictException on duplicate name', async () => {
      const dto: CreateEventTypeDto = { name: 'Concert' };
      service.create.mockRejectedValue(new ConflictException('already exists'));

      await expect(controller.create(dto)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('PATCH /event-types/:id', () => {
    it('updates an event type', async () => {
      const dto: UpdateEventTypeDto = { name: 'New Name' };
      service.update.mockResolvedValue({ id: 'et-1', name: 'New Name' });

      const result = await controller.update('et-1', dto);

      expect(result).toEqual({ id: 'et-1', name: 'New Name' });
      expect(service.update).toHaveBeenCalledWith('et-1', dto);
    });

    it('throws NotFoundException when not found', async () => {
      service.update.mockRejectedValue(new NotFoundException('not found'));

      await expect(
        controller.update('et-unknown', { name: 'X' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('DELETE /event-types/:id', () => {
    it('deletes an event type and returns void', async () => {
      service.remove.mockResolvedValue(undefined);

      await expect(controller.remove('et-1')).resolves.toBeUndefined();
      expect(service.remove).toHaveBeenCalledWith('et-1');
    });

    it('throws ConflictException when used in bookings', async () => {
      service.remove.mockRejectedValue(new ConflictException('used in bookings'));

      await expect(controller.remove('et-1')).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('route metadata', () => {
    it('POST has RequirePermissions(event_types.create)', () => {
      const metadata = Reflect.getMetadata(
        'require_permissions',
        (controller as any).create,
      );
      expect(metadata).toEqual(['event_types.create']);
    });

    it('PATCH has RequirePermissions(event_types.update)', () => {
      const metadata = Reflect.getMetadata(
        'require_permissions',
        (controller as any).update,
      );
      expect(metadata).toEqual(['event_types.update']);
    });

    it('DELETE has RequirePermissions(event_types.delete)', () => {
      const metadata = Reflect.getMetadata(
        'require_permissions',
        (controller as any).remove,
      );
      expect(metadata).toEqual(['event_types.delete']);
    });
  });
});
