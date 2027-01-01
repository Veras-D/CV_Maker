import { RemoteJob } from '../types/jobSearch';
import { assessJobRepost } from './repostedJobService';

export interface GhostJobAssessment {
  isGhost: boolean;
  score: number;
  reasons: string[];
  isEvergreen: boolean;
  isStale: boolean;
  isReposted: boolean;
  repostCount?: number;
  firstSeenDaysAgo?: number;
  ageDays?: number;
}

const TITLE_EVERGREEN_PATTERNS = [
  /\btalent (?:pool|community|network)\b/i,
  /\b(?:future|upcoming) (?:opportunities|openings|roles)\b/i,
  /\bgeneral application\b/i,
  /\bexpression of interest\b/i,
  /\bspeculative application\b/i,
  /\bopen application\b/i,
  /\bevergreen\b/i,
  /\bkeep in touch\b/i
];

const DESC_EVERGREEN_PATTERNS = [
  /\bjoin our talent (?:pool|community|network)\b/i,
  /\bthis is a pipeline (?:role|requisition|position)\b/i,
  /\bnot an active (?:opening|role|job|hire)\b/i,
  /\bin anticipation of future (?:openings|hiring|needs|growth)\b/i,
  /\bexpression of interest for future\b/i,
  /\bgeneral application for consideration\b/i,
  /\bwe are always looking for talent\b/i,
  /\bcontinuous hiring pipeline\b/i
];

function calculateJobAgeDays(publishedAt?: string): number | undefined {
  if (!publishedAt) return undefined;
  const pubTime = new Date(publishedAt).getTime();
  if (Number.isNaN(pubTime)) return undefined;

  const diffMs = Date.now() - pubTime;
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

function evaluateEvergreen(
  title: string,
  desc: string
): { isEvergreen: boolean; score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  let isEvergreen = false;

  const matchedTitle = TITLE_EVERGREEN_PATTERNS.some(p => p.test(title));
  if (matchedTitle) {
    score += 60;
    isEvergreen = true;
    reasons.push('Job title indicates a general talent pool or future pipeline rather than an immediate opening');
  }

  const matchedDesc = DESC_EVERGREEN_PATTERNS.some(p => p.test(desc));
  if (matchedDesc) {
    score += 45;
    isEvergreen = true;
    reasons.push('Description mentions future opportunities, continuous talent community, or pipeline requisition');
  }

  return { isEvergreen, score, reasons };
}

function evaluateAge(ageDays?: number): { isStale: boolean; score: number; reasons: string[] } {
  if (ageDays === undefined) return { isStale: false, score: 0, reasons: [] };

  if (ageDays >= 90) {
    return {
      isStale: true,
      score: 75,
      reasons: [`Listing was posted ${ageDays} days ago (> 90 days active)`]
    };
  }
  if (ageDays >= 45) {
    return {
      isStale: true,
      score: 55,
      reasons: [`Listing was posted ${ageDays} days ago (> 45 days active)`]
    };
  }
  if (ageDays >= 30) {
    return {
      isStale: true,
      score: 35,
      reasons: [`Listing was posted ${ageDays} days ago (> 30 days active)`]
    };
  }

  return { isStale: false, score: 0, reasons: [] };
}

export function assessGhostJob(job: RemoteJob, activeBatch?: RemoteJob[]): GhostJobAssessment {
  const ageDays = calculateJobAgeDays(job.publishedAt);
  const title = job.title || '';
  const desc = job.descriptionPlain || '';

  const evergreen = evaluateEvergreen(title, desc);
  const age = evaluateAge(ageDays);
  const repost = assessJobRepost(job, activeBatch);

  const repostScore = repost.isReposted ? Math.min(80, 40 + (repost.repostCount - 1) * 20) : 0;
  const totalScore = Math.min(100, evergreen.score + age.score + repostScore);
  const reasons = [...evergreen.reasons, ...age.reasons, ...repost.reasons];

  const isGhost = evergreen.isEvergreen || age.isStale || repost.isReposted || totalScore >= 50;

  return {
    isGhost,
    score: totalScore,
    reasons,
    isEvergreen: evergreen.isEvergreen,
    isStale: age.isStale,
    isReposted: repost.isReposted,
    repostCount: repost.repostCount,
    firstSeenDaysAgo: repost.firstSeenDaysAgo,
    ageDays
  };
}
