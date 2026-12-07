import { AdminUser } from './admin-user.entity';
import { BeliefVote } from './belief-vote.entity';
import { Bookmark } from './bookmark.entity';
import { Channel } from './channel.entity';
import { DoxxRule } from './doxx-rule.entity';
import { EphemeralSession } from './ephemeral-session.entity';
import { ModerationLog } from './moderation-log.entity';
import { PancaReaction } from './panca-reaction.entity';
import { Reply } from './reply.entity';
import { Report } from './report.entity';
import { Thread } from './thread.entity';
import { TribunalVote } from './tribunal-vote.entity';

export const ALL_ENTITIES = [
  EphemeralSession,
  Channel,
  Thread,
  Reply,
  BeliefVote,
  PancaReaction,
  Bookmark,
  Report,
  TribunalVote,
  DoxxRule,
  AdminUser,
  ModerationLog,
];

export {
  AdminUser,
  BeliefVote,
  Bookmark,
  Channel,
  DoxxRule,
  EphemeralSession,
  ModerationLog,
  PancaReaction,
  Reply,
  Report,
  Thread,
  TribunalVote,
};
