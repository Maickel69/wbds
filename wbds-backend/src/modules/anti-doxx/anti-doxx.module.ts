import { Injectable, Module } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DoxxAction, DoxxRule } from '../../database/entities/doxx-rule.entity';

export interface AntiDoxxCheckResult {
  allowed: boolean;
  sanitizedText: string;
  quarantine: boolean;
  triggeredRuleIds: number[];
  triggeredNames: string[];
  blockedReason: string | null;
}

@Injectable()
export class AntiDoxxService {
  constructor(
    @InjectRepository(DoxxRule)
    private readonly ruleRepo: Repository<DoxxRule>,
  ) {}

  async inspectAndSanitize(rawText: string, persistHits = true): Promise<AntiDoxxCheckResult> {
    const activeRules = await this.ruleRepo.find({ where: { isActive: true } });
    return this.evaluateWithRules(rawText, activeRules, persistHits);
  }

  async evaluateWithRules(
    rawText: string,
    rules: DoxxRule[],
    persistHits = false,
  ): Promise<AntiDoxxCheckResult> {
    let sanitizedText = rawText;
    let allowed = true;
    let quarantine = false;
    let blockedReason: string | null = null;
    const triggeredRuleIds: number[] = [];
    const triggeredNames: string[] = [];

    for (const rule of rules) {
      let regex: RegExp;
      try {
        regex = new RegExp(rule.pattern, 'gi');
      } catch {
        continue;
      }

      if (!regex.test(sanitizedText)) {
        continue;
      }

      triggeredRuleIds.push(rule.id);
      triggeredNames.push(rule.name);
      // Reset lastIndex before replacing
      regex.lastIndex = 0;

      if (rule.action === DoxxAction.BLOCK) {
        allowed = false;
        blockedReason = `Contenido bloqueado por regla anti-doxxing: ${rule.name}. Evita publicar DNI, teléfonos o datos privados.`;
      } else if (rule.action === DoxxAction.QUARANTINE) {
        quarantine = true;
        sanitizedText = sanitizedText.replace(regex, `[${rule.name.toUpperCase()} CENSURADO]`);
      } else {
        sanitizedText = sanitizedText.replace(regex, '[DATO CENSURADO]');
      }
    }

    if (persistHits && triggeredRuleIds.length > 0) {
      await this.ruleRepo.increment({ id: In(triggeredRuleIds) }, 'hitsCount', 1);
    }

    return {
      allowed,
      sanitizedText,
      quarantine,
      triggeredRuleIds,
      triggeredNames,
      blockedReason,
    };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([DoxxRule])],
  providers: [AntiDoxxService],
  exports: [AntiDoxxService, TypeOrmModule],
})
export class AntiDoxxModule {}
