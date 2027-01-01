import { RemoteJob } from '../types/jobSearch';

export interface JobPostingHistoryEntry {
  fingerprint: string;
  company: string;
  title: string;
  firstSeenAt: string;
  lastSeenAt: string;
  publishedDates: string[];
  jobIds: string[];
  repostCount: number;
}

export interface JobRepostAssessment {
  isReposted: boolean;
  repostCount: number;
  firstSeenDaysAgo?: number;
  duplicateCountInBatch: number;
  reasons: string[];
}

const STORAGE_KEY = 'cv_maker_job_repost_history_v1';
const MAX_STORED_ENTRIES = 2000;

export function normalizeJobFingerprint(company: string, title: string): string {
  const compClean = (company || '')
    .toLowerCase()
    .trim()
    .replace(/\b(?:inc|llc|ltd|corp|corporation|gmbh|co)\b\.?/gi, '')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const titleClean = (title || '')
    .toLowerCase()
    .trim()
    .replace(/\([^)]*remote[^)]*\)/gi, '')
    .replace(/\[[^\]]*remote[^\]]*\]/gi, '')
    .replace(/\b(?:remote|worldwide|hybrid|full[- ]time|contract)\b/gi, '')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return `${compClean}::${titleClean}`;
}

export function loadJobHistoryMap(): Record<string, JobPostingHistoryEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveJobHistoryMap(map: Record<string, JobPostingHistoryEntry>): void {
  try {
    const entries = Object.entries(map);
    if (entries.length > MAX_STORED_ENTRIES) {
      entries.sort((a, b) => new Date(b[1].lastSeenAt).getTime() - new Date(a[1].lastSeenAt).getTime());
      const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_ENTRIES));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage quota fallback ignored
  }
}

function updateHistoryEntry(
  entry: JobPostingHistoryEntry,
  job: RemoteJob,
  nowIso: string
): JobPostingHistoryEntry {
  const publishedDates = [...entry.publishedDates];
  let repostCount = entry.repostCount;

  if (job.publishedAt && !publishedDates.includes(job.publishedAt)) {
    publishedDates.push(job.publishedAt);
    repostCount += 1;
  }

  const jobIds = [...entry.jobIds];
  if (job.id && !jobIds.includes(job.id)) {
    jobIds.push(job.id);
    repostCount = Math.max(repostCount, jobIds.length);
  }

  return {
    ...entry,
    lastSeenAt: nowIso,
    publishedDates,
    jobIds,
    repostCount
  };
}

export function recordJobHistory(jobs: RemoteJob[]): void {
  if (!Array.isArray(jobs) || jobs.length === 0) return;

  const history = loadJobHistoryMap();
  const nowIso = new Date().toISOString();

  jobs.forEach(job => {
    const fp = normalizeJobFingerprint(job.company, job.title);
    if (!fp || fp === '::') return;

    const existing = history[fp];
    if (existing) {
      history[fp] = updateHistoryEntry(existing, job, nowIso);
    } else {
      history[fp] = {
        fingerprint: fp,
        company: job.company,
        title: job.title,
        firstSeenAt: job.publishedAt || nowIso,
        lastSeenAt: nowIso,
        publishedDates: job.publishedAt ? [job.publishedAt] : [nowIso],
        jobIds: job.id ? [job.id] : [],
        repostCount: 1
      };
    }
  });

  saveJobHistoryMap(history);
}

export function countBatchDuplicates(activeJobs?: RemoteJob[]): Map<string, number> {
  const counts = new Map<string, number>();
  if (!activeJobs || activeJobs.length === 0) return counts;

  activeJobs.forEach(j => {
    const fp = normalizeJobFingerprint(j.company, j.title);
    counts.set(fp, (counts.get(fp) || 0) + 1);
  });
  return counts;
}

function calculateFirstSeenDaysAgo(firstSeenAt?: string): number | undefined {
  if (!firstSeenAt) return undefined;
  const firstSeenTime = new Date(firstSeenAt).getTime();
  if (Number.isNaN(firstSeenTime)) return undefined;
  const diffMs = Date.now() - firstSeenTime;
  return diffMs > 0 ? Math.floor(diffMs / (1000 * 60 * 60 * 24)) : undefined;
}

function collectRepostReasons(
  repostCount: number,
  firstSeenDaysAgo?: number,
  duplicateCountInBatch = 1
): string[] {
  const reasons: string[] = [];
  if (repostCount > 1) {
    reasons.push(`Reposted requisition: Refreshed across ${repostCount} distinct hiring cycles`);
  }
  if (firstSeenDaysAgo && firstSeenDaysAgo >= 45) {
    reasons.push(`Zombie listing: Refreshed recently, but first tracked ${firstSeenDaysAgo} days ago`);
  }
  if (duplicateCountInBatch > 1) {
    reasons.push(`Company currently has ${duplicateCountInBatch} duplicate listings open for this role`);
  }
  return reasons;
}

export function assessJobRepost(
  job: RemoteJob,
  activeBatch?: RemoteJob[]
): JobRepostAssessment {
  const fp = normalizeJobFingerprint(job.company, job.title);
  const history = loadJobHistoryMap();
  const entry = history[fp];

  const repostCount = entry ? entry.repostCount : 1;
  const firstSeenDaysAgo = calculateFirstSeenDaysAgo(entry?.firstSeenAt);

  const batchCounts = countBatchDuplicates(activeBatch);
  const duplicateCountInBatch = batchCounts.get(fp) || 1;

  const reasons = collectRepostReasons(repostCount, firstSeenDaysAgo, duplicateCountInBatch);
  const isReposted = repostCount > 1 || duplicateCountInBatch > 1 || (firstSeenDaysAgo !== undefined && firstSeenDaysAgo >= 45);

  return {
    isReposted,
    repostCount: Math.max(repostCount, duplicateCountInBatch),
    firstSeenDaysAgo,
    duplicateCountInBatch,
    reasons
  };
}
