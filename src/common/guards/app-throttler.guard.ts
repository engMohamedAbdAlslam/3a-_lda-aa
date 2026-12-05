import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const request = context.switchToHttp().getRequest<{ path?: string; url?: string }>();
    const path = (request.path ?? request.url ?? '').split('?')[0];

    return (
      path === '/health/live' ||
      path === '/health/ready' ||
      path === '/api/v1/health/live' ||
      path === '/api/v1/health/ready' ||
      path === '/metrics' ||
      path === '/api/v1/metrics'
    );
  }
}
