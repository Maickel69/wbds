import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { EphemeralSession } from '../../database/entities';

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): EphemeralSession | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.ephemeralSession as EphemeralSession | undefined;
  },
);
