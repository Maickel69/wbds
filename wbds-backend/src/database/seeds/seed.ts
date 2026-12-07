import * as bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { AdminRole, AdminUser } from '../entities/admin-user.entity';
import { Channel } from '../entities/channel.entity';
import { DoxxAction, DoxxRule } from '../entities/doxx-rule.entity';
import { EphemeralSession, SessionStatus } from '../entities/ephemeral-session.entity';
import { Thread, ThreadStatus } from '../entities/thread.entity';

async function seed() {
  await AppDataSource.initialize();

  const channelRepo = AppDataSource.getRepository(Channel);
  const ruleRepo = AppDataSource.getRepository(DoxxRule);
  const adminRepo = AppDataSource.getRepository(AdminUser);
  const sessionRepo = AppDataSource.getRepository(EphemeralSession);
  const threadRepo = AppDataSource.getRepository(Thread);

  const channelsData = [
    { slug: 'huevadas', name: 'Huevadas', description: 'Debates random y cosas de la combi' },
    { slug: 'chamba', name: 'Chamba', description: 'Oficinas, gerentes y secretos de agencia' },
    { slug: 'u', name: 'La U', description: 'Campus, profes y sustentaciones' },
    { slug: 'farandula', name: 'Farándula', description: 'Eventos, influencers y vida nocturna' },
    { slug: 'amor', name: 'Amores', description: 'Exs, vistos y dramas del corazón' },
  ];

  for (const ch of channelsData) {
    const exists = await channelRepo.findOne({ where: { slug: ch.slug } });
    if (!exists) await channelRepo.save(channelRepo.create(ch));
  }

  const rulesData = [
    { name: 'DNI Peruano (8 dígitos)', pattern: '\\b\\d{8}\\b', action: DoxxAction.BLOCK, isActive: true },
    { name: 'Celular Perú (9 dígitos)', pattern: '\\b9\\d{8}\\b', action: DoxxAction.BLOCK, isActive: true },
    {
      name: 'Correo Electrónico',
      pattern: '[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}',
      action: DoxxAction.REDACT,
      isActive: true,
    },
    { name: 'Placa Vehicular Perú', pattern: '\\b[A-Z0-9]{3}-\\d{3}\\b', action: DoxxAction.QUARANTINE, isActive: true },
    { name: 'Mención directa (@usuario)', pattern: '@[a-zA-Z0-9._-]{3,}', action: DoxxAction.REDACT, isActive: true },
  ];

  for (const r of rulesData) {
    const exists = await ruleRepo.findOne({ where: { name: r.name } });
    if (!exists) await ruleRepo.save(ruleRepo.create(r));
  }

  const adminUser = process.env.ADMIN_SEED_USER ?? 'admin';
  const adminPass = process.env.ADMIN_SEED_PASSWORD ?? 'AdminWbds2026!';
  if (!(await adminRepo.findOne({ where: { username: adminUser } }))) {
    await adminRepo.save(
      adminRepo.create({
        username: adminUser,
        passwordHash: await bcrypt.hash(adminPass, 10),
        role: AdminRole.SUPER_ADMIN,
      }),
    );
  }

  const countThreads = await threadRepo.count();
  if (countThreads === 0) {
    const demoSession = await sessionRepo.save(
      sessionRepo.create({
        tokenHash: 'seed_hash_demo_vecino_3b',
        alias: 'Vecino del 3B',
        avatarEmoji: '🕶️',
        status: SessionStatus.ACTIVE,
        expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      }),
    );
    const chamba = await channelRepo.findOneByOrFail({ slug: 'chamba' });
    await threadRepo.save(
      threadRepo.create({
        sessionId: demoSession.id,
        channelId: chamba.id,
        content:
          'En la agencia botaron hoy a dos gerentes. Usaban la plata de la pauta de Meta para viajar a Máncora.',
        sanitizedContent:
          'En la agencia botaron hoy a dos gerentes. Usaban la plata de la pauta de Meta para viajar a Máncora.',
        pancaLevel: 3,
        status: ThreadStatus.ACTIVE,
        pancaCount: 189,
        beliefYesCount: 142,
        beliefNoCount: 31,
        scovilleScore: 96.4,
      }),
    );
  }

  await AppDataSource.destroy();
  console.log('Seed de Wbds (MySQL 8) completado correctamente.');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
