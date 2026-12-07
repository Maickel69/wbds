export interface DoxxMatch {
  id: string;
  label: string;
  severity: 'BLOCK' | 'REDACT' | 'QUARANTINE';
}

const DOXX_PATTERNS: Array<{
  id: string;
  label: string;
  regex: RegExp;
  severity: 'BLOCK' | 'REDACT' | 'QUARANTINE';
  replacement: string;
}> = [
  {
    id: 'dni',
    label: 'DNI (8 dígitos)',
    regex: /\b\d{8}\b/g,
    severity: 'BLOCK',
    replacement: '[DNI CENSURADO]',
  },
  {
    id: 'phone',
    label: 'Celular Perú',
    regex: /\b9\d{8}\b/g,
    severity: 'BLOCK',
    replacement: '[CELULAR CENSURADO]',
  },
  {
    id: 'email',
    label: 'Correo electrónico',
    regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    severity: 'REDACT',
    replacement: '[CORREO CENSURADO]',
  },
  {
    id: 'plate',
    label: 'Placa vehicular',
    regex: /\b[A-Z0-9]{3}-\d{3}\b/gi,
    severity: 'QUARANTINE',
    replacement: '[PLACA CENSURADA]',
  },
  {
    id: 'mention',
    label: 'Mención @usuario',
    regex: /@[A-Za-z0-9_.]{3,}/g,
    severity: 'REDACT',
    replacement: '[USUARIO CENSURADO]',
  },
];

export function detectDoxxPatterns(text: string): DoxxMatch[] {
  const hits: DoxxMatch[] = [];
  for (const rule of DOXX_PATTERNS) {
    const testRe = new RegExp(rule.regex.source, rule.regex.flags.replace('g', ''));
    if (testRe.test(text)) {
      hits.push({ id: rule.id, label: rule.label, severity: rule.severity });
    }
  }
  return hits;
}

export function maskSensitiveText(text: string): string {
  let result = text;
  for (const rule of DOXX_PATTERNS) {
    const replaceRe = new RegExp(rule.regex.source, rule.regex.flags);
    result = result.replace(replaceRe, rule.replacement);
  }
  return result;
}
