import { CVData } from '../types/cv';
import { containsWholeKeyword } from './textProcessing';

export type AuditCheckStatus = 'pass' | 'warn' | 'fail';

export interface ResumeAuditCheck {
  id: 'quantifying_impact' | 'active_voice' | 'repetition' | 'buzzwords' | 'bullet_brevity' | 'essential_sections';
  label: string;
  category: 'Content' | 'Style' | 'Sections';
  status: AuditCheckStatus;
  score: number;
  summary: string;
  details: string[];
  suggestion?: string;
}

export interface ResumeQualityAudit {
  impactWritingScore: number;
  sectionsHealthScore: number;
  quantifiedBulletCount: number;
  totalBulletCount: number;
  checks: ResumeAuditCheck[];
}

interface BulletRecord {
  company: string;
  text: string;
}

const WEAK_OPENER_REGEX = /^(?:responsible for|helped(?: with| to)?|assisted(?: in| with)?|worked on|duties included|tasked with|participated in|involved in|handled|was responsible|i\s+|my\s+)/i;

const BUZZWORDS = [
  'synergy', 'go-getter', 'thought leader', 'rockstar', 'ninja', 'guru',
  'hard worker', 'hardworking', 'self-starter', 'detail-oriented',
  'team player', 'results-driven', 'passionate', 'dynamic',
  'think outside the box', 'proven track record', 'fast learner', 'best-in-class'
];

const VERB_ALTERNATIVES: Record<string, string> = {
  developed: 'Engineered, Built, Implemented, Delivered',
  built: 'Architected, Engineered, Shipped, Created',
  managed: 'Directed, Orchestrated, Spearheaded, Oversaw',
  worked: 'Collaborated, Partnered, Executed, Delivered',
  created: 'Designed, Launched, Pioneered, Authored',
  led: 'Spearheaded, Directed, Championed, Guided',
  implemented: 'Deployed, Delivered, Integrated, Engineered',
  improved: 'Optimized, Accelerated, Streamlined, Elevated'
};

function collectEnabledBullets(cvData: CVData): BulletRecord[] {
  const bullets: BulletRecord[] = [];
  (cvData.experiences || []).forEach(exp => {
    if (!exp.enabled) return;
    (exp.bullets || []).forEach(b => {
      if (!b.enabled) return;
      const text = (b.text?.en || b.text?.cs || '').trim();
      if (text) {
        bullets.push({ company: exp.company || 'Experience', text });
      }
    });
  });
  return bullets;
}

function truncateExcerpt(text: string, maxLen = 78): string {
  return text.length > maxLen ? `${text.slice(0, maxLen).trim()}…` : text;
}

/**
 * Checks whether a bullet contains concrete numeric metrics in digits (%, $, counts, latency, multipliers),
 * while ignoring standalone 4-digit calendar years (e.g., 2023, 2025).
 */
export function hasQuantifiedMetric(text: string): boolean {
  const withoutBareYears = text.replace(/(?<![$€£])\b(?:19|20)\d{2}\b(?![+%xXkKmMbB])/g, '');
  return /\d/.test(withoutBareYears);
}

function auditQuantifyingImpact(bullets: BulletRecord[]): {
  check: ResumeAuditCheck;
  quantifiedCount: number;
  evaluatedCount: number;
} {
  const eligible = bullets.filter(b => b.text.length >= 20);
  if (eligible.length === 0) {
    return {
      quantifiedCount: 0,
      evaluatedCount: 0,
      check: {
        id: 'quantifying_impact',
        label: 'Quantifying Impact',
        category: 'Content',
        status: 'warn',
        score: 50,
        summary: 'No experience bullets found to evaluate',
        details: [],
        suggestion: 'Add concrete bullet points with percentages, revenue, user counts, or latency gains.'
      }
    };
  }

  const unquantified = eligible.filter(b => !hasQuantifiedMetric(b.text));
  const quantifiedCount = eligible.length - unquantified.length;
  const ratio = quantifiedCount / eligible.length;
  const pct = Math.round(ratio * 100);
  const score = Math.min(100, Math.max(20, Math.round((ratio / 0.65) * 100)));
  const status: AuditCheckStatus = ratio >= 0.5 ? 'pass' : ratio >= 0.25 ? 'warn' : 'fail';

  return {
    quantifiedCount,
    evaluatedCount: eligible.length,
    check: {
      id: 'quantifying_impact',
      label: 'Quantifying Impact',
      category: 'Content',
      status,
      score,
      summary: `${quantifiedCount}/${eligible.length} bullets include hard metrics (${pct}%)`,
      details: unquantified.slice(0, 4).map(b => `${b.company}: "${truncateExcerpt(b.text)}"`),
      suggestion: unquantified.length > 0
        ? 'Add digits (e.g., 35% faster, $120k saved, 12 engineers, 99.9% uptime). Spelled-out numbers are ignored by ATS.'
        : undefined
    }
  };
}

function auditActiveVoice(bullets: BulletRecord[]): ResumeAuditCheck {
  if (bullets.length === 0) {
    return {
      id: 'active_voice',
      label: 'Active Voice & Action Verbs',
      category: 'Style',
      status: 'warn',
      score: 60,
      summary: 'No bullets to evaluate',
      details: []
    };
  }

  const weakBullets = bullets.filter(b => WEAK_OPENER_REGEX.test(b.text));
  const ratio = (bullets.length - weakBullets.length) / bullets.length;
  const score = Math.round(ratio * 100);
  const status: AuditCheckStatus = weakBullets.length === 0 ? 'pass' : weakBullets.length <= 2 ? 'warn' : 'fail';

  return {
    id: 'active_voice',
    label: 'Active Voice & Action Verbs',
    category: 'Style',
    status,
    score,
    summary: weakBullets.length === 0
      ? 'All bullets open with active voice'
      : `${weakBullets.length} bullet${weakBullets.length > 1 ? 's' : ''} use passive or weak openers`,
    details: weakBullets.slice(0, 4).map(b => `${b.company}: "${truncateExcerpt(b.text)}"`),
    suggestion: weakBullets.length > 0
      ? 'Replace phrases like "Responsible for" or "Worked on" with direct action verbs (Architected, Led, Reduced, Shipped).'
      : undefined
  };
}

function auditVerbRepetition(bullets: BulletRecord[]): ResumeAuditCheck {
  const openerCounts = new Map<string, number>();
  bullets.forEach(b => {
    const firstWord = b.text.split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, '').toLowerCase() || '';
    if (firstWord.length >= 3) {
      openerCounts.set(firstWord, (openerCounts.get(firstWord) || 0) + 1);
    }
  });

  const threshold = bullets.length <= 6 ? 2 : 3;
  const repeated = Array.from(openerCounts.entries())
    .filter(([_, count]) => count >= threshold)
    .sort((a, b) => b[1] - a[1]);

  const penalty = repeated.reduce((acc, [_, count]) => acc + (count - threshold + 1) * 15, 0);
  const score = Math.max(35, 100 - penalty);
  const status: AuditCheckStatus = repeated.length === 0 ? 'pass' : repeated.length === 1 ? 'warn' : 'fail';

  const details = repeated.slice(0, 4).map(([verb, count]) => {
    const cap = verb.charAt(0).toUpperCase() + verb.slice(1);
    const alts = VERB_ALTERNATIVES[verb];
    return alts ? `"${cap}" used ${count}x — try: ${alts}` : `"${cap}" starts ${count} bullets`;
  });

  return {
    id: 'repetition',
    label: 'Verb Variety & Repetition',
    category: 'Content',
    status,
    score,
    summary: repeated.length === 0
      ? 'Strong action-verb variety across bullets'
      : `${repeated.length} opening verb${repeated.length > 1 ? 's' : ''} repeated too often`,
    details,
    suggestion: repeated.length > 0
      ? 'Vary opening verbs so recruiters scan distinct achievements instead of repetitive phrasing.'
      : undefined
  };
}

function auditBuzzwords(cvData: CVData, bullets: BulletRecord[]): ResumeAuditCheck {
  const fullText = [
    cvData.profile?.summary?.en || '',
    cvData.profile?.summary?.cs || '',
    ...bullets.map(b => b.text)
  ].join(' ');

  const found = BUZZWORDS.filter(bw => containsWholeKeyword(fullText, bw));
  const score = Math.max(40, 100 - found.length * 20);
  const status: AuditCheckStatus = found.length === 0 ? 'pass' : found.length <= 2 ? 'warn' : 'fail';

  return {
    id: 'buzzwords',
    label: 'Buzzwords & Clichés',
    category: 'Style',
    status,
    score,
    summary: found.length === 0
      ? 'No vague clichés or buzzwords detected'
      : `Found ${found.length} cliché${found.length > 1 ? 's' : ''}: ${found.slice(0, 3).join(', ')}`,
    details: found.map(bw => `Cliché detected: "${bw}"`),
    suggestion: found.length > 0
      ? 'Replace generic self-descriptions with concrete project outcomes and tools.'
      : undefined
  };
}

function auditBulletBrevity(bullets: BulletRecord[]): ResumeAuditCheck {
  if (bullets.length === 0) {
    return {
      id: 'bullet_brevity',
      label: 'Bullet Length & Brevity',
      category: 'Style',
      status: 'warn',
      score: 60,
      summary: 'No bullets to measure',
      details: []
    };
  }

  const tooLong = bullets.filter(b => b.text.length > 220);
  const tooShort = bullets.filter(b => b.text.length < 25);
  const flaggedCount = tooLong.length + tooShort.length;
  const score = Math.max(40, Math.round(((bullets.length - flaggedCount) / bullets.length) * 100));
  const status: AuditCheckStatus = flaggedCount === 0 ? 'pass' : flaggedCount <= 2 ? 'warn' : 'fail';

  const details = [
    ...tooLong.slice(0, 3).map(b => `Too long (${b.text.length} chars) — ${b.company}: "${truncateExcerpt(b.text)}"`),
    ...tooShort.slice(0, 2).map(b => `Too brief (${b.text.length} chars) — ${b.company}: "${b.text}"`)
  ];

  return {
    id: 'bullet_brevity',
    label: 'Bullet Length & Brevity',
    category: 'Style',
    status,
    score,
    summary: flaggedCount === 0
      ? 'Concise 1–2 line bullets for fast skimming'
      : `${tooLong.length} overly long, ${tooShort.length} too brief`,
    details,
    suggestion: flaggedCount > 0
      ? 'Keep each bullet between 60 and 180 characters (~1–2 lines) to avoid walls of text.'
      : undefined
  };
}

function getMissingEssentialSections(cvData: CVData): string[] {
  const p = cvData.profile;
  const hasContactLink = [p?.phone, p?.linkedinUrl, p?.githubUrl, p?.portfolioUrl].some(v => Boolean(v?.trim()));
  const hasIntro = Boolean(p?.headline?.en?.trim() || p?.summary?.en?.trim());
  const hasDatedExp = (cvData.experiences || []).some(
    e => e.enabled && Boolean(e.startDate?.trim()) && e.bullets.filter(b => b.enabled).length >= 2
  );
  const hasSkills = (cvData.skillCategories || []).some(c => c.skills.some(s => s.enabled));
  const hasEducation = (cvData.education || []).some(ed => ed.enabled && Boolean(ed.institution?.trim()));

  const checks: Array<[boolean, string]> = [
    [Boolean(p?.email && p.email.includes('@')), 'Valid email address'],
    [hasContactLink, 'Phone or LinkedIn/GitHub link'],
    [hasIntro, 'Professional headline or summary'],
    [hasDatedExp, 'Work Experience with dates & ≥ 2 bullets'],
    [hasSkills, 'Technical Skills section'],
    [hasEducation, 'Education section']
  ];

  return checks.filter(([ok]) => !ok).map(([, label]) => label);
}

function auditEssentialSections(cvData: CVData): ResumeAuditCheck {
  const missing = getMissingEssentialSections(cvData);
  const passed = 6 - missing.length;
  const score = Math.max(30, Math.round((passed / 6) * 100));
  const status: AuditCheckStatus = missing.length === 0 ? 'pass' : missing.length === 1 ? 'warn' : 'fail';

  return {
    id: 'essential_sections',
    label: 'Essential Sections & Contact',
    category: 'Sections',
    status,
    score,
    summary: missing.length === 0
      ? 'All 6 core ATS sections & contact fields present'
      : `Missing ${missing.length} core item${missing.length > 1 ? 's' : ''}`,
    details: missing.map(item => `Missing: ${item}`),
    suggestion: missing.length > 0
      ? 'Standard ATS parsers expect Contact Info, Summary, Dated Experience, Skills, and Education.'
      : undefined
  };
}

export function auditResumeQuality(cvData: CVData): ResumeQualityAudit {
  const bullets = collectEnabledBullets(cvData);

  const impact = auditQuantifyingImpact(bullets);
  const activeVoice = auditActiveVoice(bullets);
  const repetition = auditVerbRepetition(bullets);
  const buzzwords = auditBuzzwords(cvData, bullets);
  const brevity = auditBulletBrevity(bullets);
  const sections = auditEssentialSections(cvData);

  const impactWritingScore = Math.round(
    impact.check.score * 0.35 +
    activeVoice.score * 0.25 +
    repetition.score * 0.15 +
    buzzwords.score * 0.15 +
    brevity.score * 0.10
  );

  return {
    impactWritingScore: Math.min(100, Math.max(25, impactWritingScore)),
    sectionsHealthScore: sections.score,
    quantifiedBulletCount: impact.quantifiedCount,
    totalBulletCount: impact.evaluatedCount,
    checks: [impact.check, activeVoice, repetition, buzzwords, brevity, sections]
  };
}
