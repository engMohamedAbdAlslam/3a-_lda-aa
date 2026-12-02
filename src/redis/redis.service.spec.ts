import { ConfigService } from '@nestjs/config';
import { RedisService } from './redis.service.js';
import { createClient } from 'redis';

const { mockRedisClient, mockCreateClient } = vi.hoisted(() => ({
  mockRedisClient: {
    isOpen: true,
    connect: vi.fn(),
    quit: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    on: vi.fn(),
  },
  mockCreateClient: vi.fn(),
}));

vi.mock('redis', () => ({
  createClient: mockCreateClient,
}));

describe('RedisService', () => {
  let service: RedisService;
  const configService = {
    getOrThrow: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockRedisClient.isOpen = true;
    mockRedisClient.connect.mockResolvedValue(undefined);
    mockRedisClient.quit.mockResolvedValue('OK');
    mockRedisClient.get.mockResolvedValue(null);
    mockRedisClient.set.mockResolvedValue('OK');
    mockRedisClient.del.mockResolvedValue(1);

    configService.getOrThrow.mockReturnValue(
      'redis://localhost:6379',
    );

    mockCreateClient.mockReturnValue(mockRedisClient);

    service = new RedisService(
      configService as unknown as ConfigService,
    );
  });

  describe('constructor', () => {
    it('creates a Redis client using REDIS_URL', () => {
      expect(configService.getOrThrow).toHaveBeenCalledWith('REDIS_URL');
      expect(createClient).toHaveBeenCalledWith({
        url: 'redis://localhost:6379',
      });
    });
  });

  describe('get', () => {
    it('returns null when the key does not exist', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      await expect(service.get('missing-key')).resolves.toBeNull();
    });

    it('parses and returns stored JSON data', async () => {
      mockRedisClient.get.mockResolvedValue(
        '{"name":"3alda2a","active":true}',
      );

      await expect(service.get('project')).resolves.toEqual({
        name: '3alda2a',
        active: true,
      });

      expect(mockRedisClient.get).toHaveBeenCalledWith('project');
    });
  });

  describe('set', () => {
    it('stores JSON data with the default TTL of 300 seconds', async () => {
      const value = { name: '3alda2a' };

      await service.set('project', value);

      expect(mockRedisClient.set).toHaveBeenCalledWith(
        'project',
        JSON.stringify(value),
        { EX: 300 },
      );
    });

    it('uses a custom TTL when provided', async () => {
      await service.set('project', { active: true }, 60);

      expect(mockRedisClient.set).toHaveBeenCalledWith(
        'project',
        '{"active":true}',
        { EX: 60 },
      );
    });
  });

  describe('del', () => {
    it('deletes the requested key', async () => {
      await service.del('project');

      expect(mockRedisClient.del).toHaveBeenCalledWith('project');
    });
  });

  describe('lifecycle', () => {
    it('connects to Redis when the module initializes', async () => {
      await service.onModuleInit();

      expect(mockRedisClient.connect).toHaveBeenCalledOnce();
    });

    it('closes the connection when the module is destroyed', async () => {
      mockRedisClient.isOpen = true;

      await service.onModuleDestroy();

      expect(mockRedisClient.quit).toHaveBeenCalledOnce();
    });

    it('does not close an already closed connection', async () => {
      mockRedisClient.isOpen = false;

      await service.onModuleDestroy();

      expect(mockRedisClient.quit).not.toHaveBeenCalled();
    });
  });
});
