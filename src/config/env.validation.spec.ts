import { envValidationSchema } from './env.validation.js';

describe('envValidationSchema', () => {
  const base = {
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_USER: 'postgres',
    DB_PASSWORD: 'password',
    DB_NAME: 'party_bands_v1',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'change_me_access_secret',
    JWT_REFRESH_SECRET: 'change_me_refresh_secret',
  };

  it('allows local/dev placeholder secrets', () => {
    const { error, value } = envValidationSchema.validate(
      { ...base, NODE_ENV: 'development' },
      { abortEarly: false },
    );

    expect(error).toBeUndefined();
    expect(value.NODE_ENV).toBe('development');
  });

  it('fails fast in production for placeholder JWT/Observe secrets', () => {
    const { error } = envValidationSchema.validate(
      {
        ...base,
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'change_me_access_secret',
        JWT_REFRESH_SECRET: 'change_me_refresh_secret',
        OBSERVE_APP_KEY: 'YOUR_APP_KEY',
        OBSERVE_APP_SECRET: 'YOUR_APP_SECRET',
      },
      { abortEarly: false },
    );

    expect(error).toBeDefined();
    const messages = (error?.details ?? []).map((d) => d.message).join(' | ');
    expect(messages).toContain('JWT_ACCESS_SECRET');
    expect(messages).toContain('JWT_REFRESH_SECRET');
    expect(messages).toContain('OBSERVE_APP_KEY');
    expect(messages).toContain('OBSERVE_APP_SECRET');
  });
});
