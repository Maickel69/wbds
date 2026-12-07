import { DoxxAction, DoxxRule } from '../../database/entities/doxx-rule.entity';
import { AntiDoxxService } from './anti-doxx.module';

describe('AntiDoxxService', () => {
  const fakeRepo = {
    find: jest.fn(),
    increment: jest.fn(),
  } as any;

  const service = new AntiDoxxService(fakeRepo);

  const rules: DoxxRule[] = [
    {
      id: 1,
      name: 'DNI Peruano (8 dígitos)',
      pattern: '\\b\\d{8}\\b',
      action: DoxxAction.BLOCK,
      isActive: true,
      hitsCount: 0,
      updatedAt: new Date(),
    },
    {
      id: 2,
      name: 'Celular Perú (9 dígitos)',
      pattern: '\\b9\\d{8}\\b',
      action: DoxxAction.BLOCK,
      isActive: true,
      hitsCount: 0,
      updatedAt: new Date(),
    },
    {
      id: 3,
      name: 'Correo Electrónico',
      pattern: '[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}',
      action: DoxxAction.REDACT,
      isActive: true,
      hitsCount: 0,
      updatedAt: new Date(),
    },
    {
      id: 4,
      name: 'Placa Vehicular Perú',
      pattern: '\\b[A-Z0-9]{3}-\\d{3}\\b',
      action: DoxxAction.QUARANTINE,
      isActive: true,
      hitsCount: 0,
      updatedAt: new Date(),
    },
  ];

  it('bloquea publicaciones que incluyan un DNI peruano de 8 dígitos', async () => {
    const res = await service.evaluateWithRules('Su DNI es 45891234 y vive en Lince', rules);
    expect(res.allowed).toBe(false);
    expect(res.triggeredNames).toContain('DNI Peruano (8 dígitos)');
  });

  it('bloquea números celulares peruanos de 9 dígitos', async () => {
    const res = await service.evaluateWithRules('Llámenlo al 987654321 ahora', rules);
    expect(res.allowed).toBe(false);
    expect(res.triggeredNames).toContain('Celular Perú (9 dígitos)');
  });

  it('censura correos sin bloquear la publicación', async () => {
    const res = await service.evaluateWithRules('Escribió desde jefe@empresa.pe a las 2am', rules);
    expect(res.allowed).toBe(true);
    expect(res.quarantine).toBe(false);
    expect(res.sanitizedText).toContain('[DATO CENSURADO]');
    expect(res.sanitizedText).not.toContain('jefe@empresa.pe');
  });

  it('envía a cuarentena preventiva cuando detecta una placa vehicular', async () => {
    const res = await service.evaluateWithRules('El auto placa ABC-123 chocó la reja', rules);
    expect(res.allowed).toBe(true);
    expect(res.quarantine).toBe(true);
    expect(res.sanitizedText).toContain('[PLACA VEHICULAR PERÚ CENSURADO]');
  });

  it('permite chismes limpios sin datos personales', async () => {
    const res = await service.evaluateWithRules(
      'En la agencia botaron a dos gerentes que viajaron a Máncora.',
      rules,
    );
    expect(res.allowed).toBe(true);
    expect(res.quarantine).toBe(false);
    expect(res.triggeredRuleIds).toHaveLength(0);
  });
});
