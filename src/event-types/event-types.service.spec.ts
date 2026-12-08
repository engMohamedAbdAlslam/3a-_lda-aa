import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { FindOperator } from 'typeorm';
import { EventType } from './entities/event-type.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { EventTypesService } from './event-types.service.js';
import { CreateEventTypeDto } from './dto/create-event-type.dto.js';
import { UpdateEventTypeDto } from './dto/update-event-type.dto.js';

describe('EventTypesService', () => {
  let service: EventTypesService;

  const eventTypeRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };

  const bookingRepository = {
    findOne: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventTypesService,
        { provide: getRepositoryToken(EventType), useValue: eventTypeRepository },
        { provide: getRepositoryToken(Booking), useValue: bookingRepository },
      ],
    }).compile();

    service = module.get(EventTypesService);
  });

  describe('findAll', () => {
    it('returns event types ordered by name ascending', async () => {
      const types = [{ id: 'et-1', name: 'Birthday' }, { id: 'et-2', name: 'Wedding' }];
      eventTypeRepository.find.mockResolvedValue(types);

      const result = await service.findAll();

      expect(result).toEqual(types);
      expect(eventTypeRepository.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
    });
  });

  describe('create', () => {
    it('creates a new event type successfully', async () => {
      const dto: CreateEventTypeDto = { name: 'Wedding' };
      eventTypeRepository.findOne.mockResolvedValue(null);
      eventTypeRepository.create.mockReturnValue({ name: 'Wedding' } as EventType);
      eventTypeRepository.save.mockResolvedValue({ id: 'et-1', name: 'Wedding' } as EventType);

      const result = await service.create(dto);

      expect(result).toEqual({ id: 'et-1', name: 'Wedding' });
      expect(eventTypeRepository.create).toHaveBeenCalledWith({ name: 'Wedding' });
      expect(eventTypeRepository.save).toHaveBeenCalledTimes(1);
    });

    it('throws ConflictException when name already exists (case sensitive exact match)', async () => {
      const dto: CreateEventTypeDto = { name: 'Wedding' };
      eventTypeRepository.findOne.mockResolvedValue({ id: 'et-1', name: 'Wedding' } as EventType);

      await expect(service.create(dto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('creates Concert then rejects concert using LOWER(name)', async () => {
      eventTypeRepository.findOne.mockResolvedValueOnce(null);
      eventTypeRepository.create.mockReturnValue({ name: 'Concert' } as EventType);
      eventTypeRepository.save.mockResolvedValue({ id: 'et-1', name: 'Concert' } as EventType);
      await expect(service.create({ name: 'Concert' })).resolves.toEqual({
        id: 'et-1',
        name: 'Concert',
      });

      eventTypeRepository.findOne.mockResolvedValueOnce({ id: 'et-1', name: 'Concert' } as EventType);
      await expect(service.create({ name: 'concert' })).rejects.toBeInstanceOf(
        ConflictException,
      );

      const condition = eventTypeRepository.findOne.mock.calls[1][0].where.name;
      expect(condition).toBeInstanceOf(FindOperator);
      expect(condition.type).toBe('raw');
      expect(condition.getSql()).toContain('LOWER(');
    });

    it('converts a postgres 23505 error on create into ConflictException', async () => {
      eventTypeRepository.findOne.mockResolvedValue(null);
      eventTypeRepository.create.mockReturnValue({ name: 'Wedding' } as EventType);
      eventTypeRepository.save.mockRejectedValue({ driverError: { code: '23505' } });

      await expect(service.create({ name: 'Wedding' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('update', () => {
    it('updates an event type successfully', async () => {
      const dto: UpdateEventTypeDto = { name: 'Updated Name' };
      const existing = { id: 'et-1', name: 'Old Name' } as EventType;
      eventTypeRepository.findOne.mockResolvedValueOnce(existing).mockResolvedValueOnce(null);
      eventTypeRepository.save.mockResolvedValue({ id: 'et-1', name: 'Updated Name' } as EventType);

      const result = await service.update('et-1', dto);

      expect(result).toEqual({ id: 'et-1', name: 'Updated Name' });
    });

    it('throws NotFoundException when event type does not exist', async () => {
      eventTypeRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update('et-unknown', { name: 'New Name' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('allows updating to the same name for the same record', async () => {
      const dto: UpdateEventTypeDto = { name: 'Wedding' };
      const existing = { id: 'et-1', name: 'Wedding' } as EventType;
      eventTypeRepository.findOne.mockResolvedValue(existing);
      eventTypeRepository.save.mockResolvedValue(existing);

      const result = await service.update('et-1', dto);

      expect(result).toEqual(existing);
    });

    it('throws ConflictException when updating to a name used by another type', async () => {
      const dto: UpdateEventTypeDto = { name: 'Other Type' };
      const existing = { id: 'et-1', name: 'My Type' } as EventType;
      const other = { id: 'et-2', name: 'Other Type' } as EventType;
      eventTypeRepository.findOne.mockResolvedValueOnce(existing).mockResolvedValueOnce(other);

      await expect(service.update('et-1', dto)).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects PATCH to another type name that differs only by letter case', async () => {
      const existing = { id: 'et-1', name: 'My Type' } as EventType;
      const other = { id: 'et-2', name: 'Other Type' } as EventType;
      eventTypeRepository.findOne.mockResolvedValueOnce(existing).mockResolvedValueOnce(other);

      await expect(service.update('et-1', { name: 'other type' })).rejects.toBeInstanceOf(
        ConflictException,
      );

      const condition = eventTypeRepository.findOne.mock.calls[1][0].where.name;
      expect(condition).toBeInstanceOf(FindOperator);
      expect(condition.type).toBe('raw');
      expect(condition.getSql()).toContain('LOWER(');
    });

    it('converts a postgres 23505 error on update into ConflictException', async () => {
      const existing = { id: 'et-1', name: 'My Type' } as EventType;
      eventTypeRepository.findOne.mockResolvedValue(existing);
      eventTypeRepository.save.mockRejectedValue({ driverError: { code: '23505' } });

      await expect(service.update('et-1', { name: 'My Type' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('remove', () => {
    it('deletes an event type successfully', async () => {
      const existing = { id: 'et-1', name: 'Wedding' } as EventType;
      eventTypeRepository.findOne.mockResolvedValueOnce(existing).mockResolvedValueOnce(null);
      eventTypeRepository.remove.mockResolvedValue(undefined);

      await expect(service.remove('et-1')).resolves.toBeUndefined();
      expect(eventTypeRepository.remove).toHaveBeenCalledWith(existing);
    });

    it('throws NotFoundException when event type does not exist', async () => {
      eventTypeRepository.findOne.mockResolvedValue(null);

      await expect(service.remove('et-unknown')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws ConflictException when event type is used in bookings', async () => {
      const existing = { id: 'et-1', name: 'Wedding' } as EventType;
      eventTypeRepository.findOne.mockResolvedValueOnce(existing);
      bookingRepository.findOne.mockResolvedValueOnce({ id: 'b-1' } as Booking);

      await expect(service.remove('et-1')).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
