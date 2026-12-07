import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { EphemeralSessionGuard } from '../../common/guards/ephemeral-session.guard';
import { hashToken } from '../../common/utils/crypto.util';
import { EphemeralSession, SessionStatus } from '../../database/entities/ephemeral-session.entity';
import { VestidorService } from './vestidor.module';

describe('VestidorService & EphemeralSessionGuard', () => {
  let service: VestidorService;
  let guard: EphemeralSessionGuard;
  let sessionRepo: jest.Mocked<Repository<EphemeralSession>>;

  beforeEach(() => {
    sessionRepo = {
      create: jest.fn((data) => ({ id: 'uuid-demo-1', ...data } as EphemeralSession)),
      save: jest.fn(async (entity) => entity as EphemeralSession),
      findOne: jest.fn(),
    } as unknown as jest.Mocked<Repository<EphemeralSession>>;

    service = new VestidorService(sessionRepo);
    guard = new EphemeralSessionGuard(sessionRepo);
  });

  it('creates an ephemeral session returning raw token while hashing storage token and optional PIN', async () => {
    const result = await service.createSession({
      alias: 'Vecino del 4A',
      avatarEmoji: '🕶️',
      pin: '4321',
    });

    expect(result.token).toMatch(/^wbds_[0-9a-f]{48}$/);
    expect(hashToken(result.token)).toHaveLength(64);
    expect(result.session.alias).toBe('Vecino del 4A');
    expect(result.session.hasPin).toBe(true);
    expect(sessionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tokenHash: hashToken(result.token),
        status: SessionStatus.ACTIVE,
      }),
    );
  });

  it('marks session as BURNED on panicBurn', async () => {
    const session = {
      id: 'uuid-demo-1',
      alias: 'Vecino del 3B',
      status: SessionStatus.ACTIVE,
    } as EphemeralSession;

    const response = await service.panicBurn(session);

    expect(response.burned).toBe(true);
    expect(session.status).toBe(SessionStatus.BURNED);
    expect(sessionRepo.save).toHaveBeenCalledWith(session);
  });

  it('allows valid active ephemeral token in guard and rejects burned/expired/missing tokens', async () => {
    const validRawToken = 'abc123token';
    const activeSession = {
      id: 'uuid-valid',
      tokenHash: hashToken(validRawToken),
      status: SessionStatus.ACTIVE,
      expiresAt: new Date(Date.now() + 60_000),
    } as EphemeralSession;

    const buildContext = (token?: string) => {
      const req: Record<string, unknown> = {
        headers: token ? { 'x-session-token': token } : {},
      };
      return {
        req,
        ctx: {
          switchToHttp: () => ({ getRequest: () => req }),
        } as unknown as ExecutionContext,
      };
    };

    const missing = buildContext();
    await expect(guard.canActivate(missing.ctx)).rejects.toThrow(UnauthorizedException);

    sessionRepo.findOne.mockResolvedValueOnce(activeSession);
    const ok = buildContext(validRawToken);
    await expect(guard.canActivate(ok.ctx)).resolves.toBe(true);
    expect(ok.req.ephemeralSession).toBe(activeSession);

    sessionRepo.findOne.mockResolvedValueOnce({
      ...activeSession,
      status: SessionStatus.BURNED,
    } as EphemeralSession);
    await expect(guard.canActivate(buildContext(validRawToken).ctx)).rejects.toThrow(
      UnauthorizedException,
    );

    sessionRepo.findOne.mockResolvedValueOnce({
      ...activeSession,
      expiresAt: new Date(Date.now() - 1000),
    } as EphemeralSession);
    await expect(guard.canActivate(buildContext(validRawToken).ctx)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
