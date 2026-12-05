import * as Joi from 'joi';

const placeholderValues = new Set([
  'change_me_access_secret',
  'change_me_refresh_secret',
  'change_me_db_password',
  'change_me_admin_password',
  'YOUR_APP_KEY',
  'YOUR_APP_SECRET',
  '00000000',
  'password',
]);

function isPlaceholder(value: unknown): boolean {
  return typeof value === 'string' && placeholderValues.has(value.trim());
}

const requiredSecretInProduction = (name: string) =>
  Joi.string().custom((value: string, helpers) => {
    const root = (helpers.state?.ancestors?.[0] ?? {}) as Record<string, unknown>;
    const nodeEnv = typeof root.NODE_ENV === 'string' ? root.NODE_ENV : process.env.NODE_ENV;
    if (nodeEnv === 'production') {
      if (!value || !value.trim() || isPlaceholder(value)) {
        return helpers.message({
          custom: `${name} must be set to a non-placeholder value in production`,
        } as any);
      }
    }
    return value;
  });

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3000),

  CORS_ORIGIN: Joi.string().allow('').optional(),
  TRUST_PROXY: Joi.string().valid('true', 'false', '1', '0', 'yes', 'no', 'on', 'off', '').optional(),
  BODY_LIMIT: Joi.string().default('1mb'),
  SWAGGER_ENABLED: Joi.string().valid('true', 'false', '1', '0', 'yes', 'no', 'on', 'off', '').optional(),

  THROTTLE_TTL_MS: Joi.number().integer().positive().default(60_000),
  THROTTLE_LIMIT: Joi.number().integer().positive().default(100),
  THROTTLE_AUTH_TTL_MS: Joi.number().integer().positive().default(60_000),
  THROTTLE_AUTH_LIMIT: Joi.number().integer().positive().default(10),
  THROTTLE_PAYMENTS_TTL_MS: Joi.number().integer().positive().default(60_000),
  THROTTLE_PAYMENTS_LIMIT: Joi.number().integer().positive().default(20),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(5432),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_LOGGING: Joi.string().valid('true', 'false', '1', '0', '').optional(),
  DB_SYNCHRONIZE: Joi.string().valid('true', 'false', '1', '0', '').optional(),
  DB_POOL_MAX: Joi.number().integer().positive().default(20),
  DB_POOL_IDLE_TIMEOUT_MS: Joi.number().integer().min(0).default(30_000),
  DB_POOL_CONNECTION_TIMEOUT_MS: Joi.number().integer().min(0).default(5_000),
  DB_STATEMENT_TIMEOUT_MS: Joi.number().integer().min(0).default(10_000),
  DB_SLOW_QUERY_MS: Joi.number().integer().min(0).default(1_000),

  EXPIRY_ENABLED: Joi.string()
    .valid('true', 'false', '1', '0', 'yes', 'no', 'on', 'off', '')
    .default('true'),

  REDIS_URL: Joi.string().uri({ scheme: ['redis', 'rediss'] }).required(),

  JWT_ACCESS_SECRET: requiredSecretInProduction('JWT_ACCESS_SECRET').required(),
  JWT_ACCESS_EXPIRES_IN_SECONDS: Joi.number().integer().positive().default(900),
  JWT_REFRESH_SECRET: requiredSecretInProduction('JWT_REFRESH_SECRET').required(),
  JWT_REFRESH_EXPIRES_IN_SECONDS: Joi.number().integer().positive().default(604800),

  ADMIN_PHONE: Joi.string().optional(),
  ADMIN_PASSWORD: Joi.string().optional(),
  ADMIN_FULL_NAME: Joi.string().optional(),

  OBSERVE_APP_KEY: requiredSecretInProduction('OBSERVE_APP_KEY').allow('').default(''),
  OBSERVE_APP_SECRET: requiredSecretInProduction('OBSERVE_APP_SECRET').allow('').default(''),
}).unknown(true);
