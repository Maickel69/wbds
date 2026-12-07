import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EphemeralSession, SessionStatus } from '../../database/entities/ephemeral-session.entity';
import { hashToken } from '../utils/crypto.util';

@Injectable()
export class OptionalSessionGuard implements CanActivate {
  constructor(
    @InjectRepository(EphemeralSession)
    private readonly sessionRepo: Repository<EphemeralSession>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const rawToken = request.headers['x-session-token'];
    if (typeof rawToken !== 'string' || !rawToken.trim()) {
      return true;
    }

    const session = await this.sessionRepo.findOne({
      where: { tokenHash: hashToken(rawToken.trim()) },
    });
    if (
      session &&
      session.status === SessionStatus.ACTIVE &&
      session.expiresAt.getTime() > Date.now()
    ) {
      request.ephemeralSession = session;
    }
    return true;
  }
}
