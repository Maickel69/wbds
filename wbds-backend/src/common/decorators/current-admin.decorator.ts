import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AdminJwtPayload {
  sub: string;
  username: string;
  role: string;
}

export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AdminJwtPayload | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.adminUser as AdminJwtPayload | undefined;
  },
);
