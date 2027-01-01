import { describe, it, expect, beforeEach } from 'vitest';
import {
  filterNewestJobsOnly,
  getNewestArchivedPublishedDate,
  archiveJobsToCloud
} from './jobArchiveService';
import { RemoteJob } from '../types/jobSearch';

function createMockJob(id: string, publishedAt: string): RemoteJob {
  return {
    id,
    title: 'Frontend Engineer',
    company: 'Tech Corp',
    source: 'lever',
    url: `https://jobs.lever.co/tech/${id}`,
    location: 'Remote',
    region: 'worldwide',
    publishedAt,
    descriptionPlain: 'React and TypeScript developer.'
  };
}

describe('jobArchiveService - Incremental Filtering & Fallback Archival', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('filters only jobs published strictly after the cutoff date', () => {
    const cutoff = '2026-10-10T00:00:00Z';
    const oldJob = createMockJob('old-1', '2026-10-08T00:00:00Z');
    const sameDayJob = createMockJob('same-1', '2026-10-10T00:00:00Z');
    const newJob = createMockJob('new-1', '2026-10-12T00:00:00Z');

    const result = filterNewestJobsOnly([oldJob, sameDayJob, newJob], cutoff);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('new-1');
  });

  it('returns all jobs when cutoff date is null or undefined', () => {
    const jobs = [
      createMockJob('job-1', '2026-10-01T00:00:00Z'),
      createMockJob('job-2', '2026-10-02T00:00:00Z')
    ];

    expect(filterNewestJobsOnly(jobs, null)).toHaveLength(2);
    expect(filterNewestJobsOnly(jobs, undefined)).toHaveLength(2);
  });

  it('archives jobs with local fallback when Firebase is not yet configured', async () => {
    const jobs = [
      createMockJob('j-1', '2026-10-05T12:00:00Z'),
      createMockJob('j-2', '2026-10-14T15:00:00Z')
    ];

    const result = await archiveJobsToCloud(jobs);
    expect(result.savedCount).toBe(2);
    expect(result.newestDate).toBe('2026-10-14T15:00:00Z');

    const storedCutoff = await getNewestArchivedPublishedDate();
    expect(storedCutoff).toBe('2026-10-14T15:00:00Z');
  });
});
