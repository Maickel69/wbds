import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EphemeralSession, SessionStatus } from '../../database/entities/ephemeral-session.entity';
import { hashToken } from '../utils/crypto.util';

@Injectable()
export class EphemeralSessionGuard implements CanActivate {
  constructor(
    @InjectRepository(EphemeralSession)
    private readonly sessionRepo: Repository<EphemeralSession>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const rawToken = request.headers['x-session-token'];

    if (typeof rawToken !== 'string' || !rawToken.trim()) {
      throw new UnauthorizedException('Falta el token de sesión efímera (X-Session-Token).');
    }

    const tokenHash = hashToken(rawToken.trim());
    const session = await this.sessionRepo.findOne({ where: { tokenHash } });

    if (!session) {
      throw new UnauthorizedException('Sesión efímera no válida.');
    }
    if (session.status === SessionStatus.BURNED) {
      throw new UnauthorizedException('Esta credencial fue destruida por el Botón de Pánico.');
    }
    if (session.status === SessionStatus.EXPIRED || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Tu disfraz expiró. Elige uno nuevo en El Vestidor.');
    }

    request.ephemeralSession = session;
    return true;
  }
}
