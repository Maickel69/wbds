import { ConflictException } from '@nestjs/common';
import { Report, ReportReason } from '../../database/entities/report.entity';
import { EphemeralSession, SessionStatus } from '../../database/entities/ephemeral-session.entity';
import { Thread, ThreadStatus } from '../../database/entities/thread.entity';
import { TribunalService } from './tribunal.module';

describe('TribunalService', () => {
  const session: EphemeralSession = {
    id: 'sess-1',
    tokenHash: 'hash-1',
    alias: 'Vecino del 3B',
    avatarEmoji: '🕶️',
    pinHash: null,
    status: SessionStatus.ACTIVE,
    expiresAt: new Date(Date.now() + 60_000),
    createdAt: new Date(),
  };

  it('mueve automáticamente el hilo a QUARANTINE al recibir el 3er reporte', async () => {
    const thread = {
      id: 'thread-1',
      status: ThreadStatus.ACTIVE,
      reportCount: 2,
    } as Thread;

    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(thread)
        .mockResolvedValueOnce(null),
      create: jest.fn((_entity, data) => data),
      save: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    };

    const dataSource = {
      transaction: jest.fn((cb: any) => cb(manager)),
    } as any;

    const service = new TribunalService(dataSource, {} as any, {} as any);
    const res = await service.reportThread('thread-1', session, { reason: ReportReason.DOXXING });

    expect(res.reportCount).toBe(3);
    expect(res.quarantined).toBe(true);
    expect(manager.update).toHaveBeenCalledWith(Thread, 'thread-1', {
      reportCount: 3,
      status: ThreadStatus.QUARANTINE,
    });
  });

  it('rechaza reportes duplicados de la misma sesión efímera', async () => {
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({ id: 'thread-1', status: ThreadStatus.ACTIVE, reportCount: 1 })
        .mockResolvedValueOnce({ id: 'rep-1' } as Report),
    };
    const dataSource = { transaction: jest.fn((cb: any) => cb(manager)) } as any;
    const service = new TribunalService(dataSource, {} as any, {} as any);

    await expect(
      service.reportThread('thread-1', session, { reason: ReportReason.SPAM }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
