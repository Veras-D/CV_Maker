import { describe, it, expect, beforeEach } from 'vitest';
import {
  normalizeJobFingerprint,
  recordJobHistory,
  assessJobRepost,
  loadJobHistoryMap
} from './repostedJobService';
import { RemoteJob } from '../types/jobSearch';

function createMockJob(overrides: Partial<RemoteJob> = {}): RemoteJob {
  return {
    id: 'job-1',
    title: 'Senior Software Engineer (Remote - US)',
    company: 'Acme Technologies, Inc.',
    source: 'greenhouse',
    url: 'https://boards.greenhouse.io/acme/jobs/1',
    location: 'Remote',
    region: 'worldwide',
    publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    descriptionPlain: 'Senior Software Engineer building distributed web applications.',
    ...overrides
  };
}

describe('repostedJobService - Fingerprinting', () => {
  it('normalizes company names and role titles consistently', () => {
    const fp1 = normalizeJobFingerprint('Acme Technologies, Inc.', 'Senior Software Engineer (Remote - US)');
    const fp2 = normalizeJobFingerprint('Acme Technologies', 'Senior Software Engineer [Remote]');
    const fp3 = normalizeJobFingerprint('Acme Technologies LLC', 'Senior Software Engineer - Worldwide');

    expect(fp1).toBe('acme technologies::senior software engineer');
    expect(fp2).toBe('acme technologies::senior software engineer');
    expect(fp3).toBe('acme technologies::senior software engineer');
  });
});

describe('repostedJobService - History Ledger & Repost Tracking', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('records a new job with repost count 1', () => {
    const job = createMockJob({ id: 'job-101', publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() });
    recordJobHistory([job]);

    const assessment = assessJobRepost(job);
    expect(assessment.repostCount).toBe(1);
    expect(assessment.isReposted).toBe(false);
  });

  it('increments repost count when the same role is re-published with a new date', () => {
    const jobV1 = createMockJob({ id: 'job-101', publishedAt: '2026-09-01T12:00:00Z' });
    recordJobHistory([jobV1]);

    const jobV2 = createMockJob({ id: 'job-101', publishedAt: '2026-10-01T12:00:00Z' });
    recordJobHistory([jobV2]);

    const assessment = assessJobRepost(jobV2);
    expect(assessment.repostCount).toBe(2);
    expect(assessment.isReposted).toBe(true);
    expect(assessment.reasons.some(r => r.includes('Refreshed across 2 distinct hiring cycles'))).toBe(true);
  });

  it('increments repost count when the same role appears under a new requisition ID', () => {
    const jobV1 = createMockJob({ id: 'req-old-123' });
    recordJobHistory([jobV1]);

    const jobV2 = createMockJob({ id: 'req-new-456' });
    recordJobHistory([jobV2]);

    const assessment = assessJobRepost(jobV2);
    expect(assessment.repostCount).toBe(2);
    expect(assessment.isReposted).toBe(true);
  });

  it('flags zombie roles first tracked more than 45 days ago', () => {
    const historyMap = loadJobHistoryMap();
    const fp = normalizeJobFingerprint('Stripe', 'Staff Backend Engineer');

    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    historyMap[fp] = {
      fingerprint: fp,
      company: 'Stripe',
      title: 'Staff Backend Engineer',
      firstSeenAt: sixtyDaysAgo,
      lastSeenAt: new Date().toISOString(),
      publishedDates: [sixtyDaysAgo, new Date().toISOString()],
      jobIds: ['stripe-1'],
      repostCount: 2
    };
    localStorage.setItem('cv_maker_job_repost_history_v1', JSON.stringify(historyMap));

    const job = createMockJob({
      company: 'Stripe',
      title: 'Staff Backend Engineer',
      publishedAt: new Date().toISOString() // Fresh publication date!
    });

    const assessment = assessJobRepost(job);
    expect(assessment.isReposted).toBe(true);
    expect(assessment.firstSeenDaysAgo).toBeGreaterThanOrEqual(59);
    expect(assessment.reasons.some(r => r.includes('Zombie listing'))).toBe(true);
  });

  it('detects multiple duplicate requisitions within the same active batch', () => {
    const job1 = createMockJob({ id: 'req-1', location: 'Remote - US' });
    const job2 = createMockJob({ id: 'req-2', location: 'Remote - EU' });
    const job3 = createMockJob({ id: 'req-3', location: 'Remote - Worldwide' });

    const activeBatch = [job1, job2, job3];
    const assessment = assessJobRepost(job1, activeBatch);

    expect(assessment.duplicateCountInBatch).toBe(3);
    expect(assessment.isReposted).toBe(true);
    expect(assessment.reasons.some(r => r.includes('3 duplicate listings open'))).toBe(true);
  });
});
