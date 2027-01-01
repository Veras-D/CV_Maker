import { describe, it, expect } from 'vitest';
import { assessGhostJob } from './ghostJobDetector';
import { filterRemoteJobs } from './jobFilterEngine';
import { RemoteJob, JobSearchFiltersState } from '../types/jobSearch';

function createMockJob(overrides: Partial<RemoteJob> = {}): RemoteJob {
  return {
    id: 'job-1',
    title: 'Senior Full Stack Engineer',
    company: 'Acme Corp',
    source: 'greenhouse',
    url: 'https://boards.greenhouse.io/acme/jobs/1234',
    location: 'Remote',
    region: 'worldwide',
    publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago
    descriptionPlain: 'We are looking for a Senior Full Stack Engineer to build core cloud features immediately.',
    ...overrides
  };
}

describe('ghostJobDetector - Evergreen & Pipeline Screening', () => {
  it('detects evergreen / talent pool listings from title keywords', () => {
    const talentPoolJob = createMockJob({ title: 'Full Stack Engineer - Talent Pool' });
    const assessment1 = assessGhostJob(talentPoolJob);
    expect(assessment1.isEvergreen).toBe(true);
    expect(assessment1.isGhost).toBe(true);
    expect(assessment1.reasons.some(r => r.includes('talent pool'))).toBe(true);

    const generalAppJob = createMockJob({ title: 'General Application - Software Engineering' });
    const assessment2 = assessGhostJob(generalAppJob);
    expect(assessment2.isEvergreen).toBe(true);
    expect(assessment2.isGhost).toBe(true);

    const expressionJob = createMockJob({ title: 'Expression of Interest: DevOps Engineer' });
    const assessment3 = assessGhostJob(expressionJob);
    expect(assessment3.isEvergreen).toBe(true);
    expect(assessment3.isGhost).toBe(true);

    const futureJob = createMockJob({ title: 'Future Opportunities in Engineering' });
    const assessment4 = assessGhostJob(futureJob);
    expect(assessment4.isEvergreen).toBe(true);
    expect(assessment4.isGhost).toBe(true);
  });

  it('detects evergreen / pipeline listings from job description body', () => {
    const pipelineJob = createMockJob({
      title: 'Backend Engineer',
      descriptionPlain: 'Thank you for your interest! Join our talent community in anticipation of future openings.'
    });
    const assessment = assessGhostJob(pipelineJob);
    expect(assessment.isEvergreen).toBe(true);
    expect(assessment.isGhost).toBe(true);
    expect(assessment.reasons.some(r => r.includes('future opportunities'))).toBe(true);
  });

  it('marks active immediate requisitions as not ghost/evergreen', () => {
    const activeJob = createMockJob({
      title: 'Senior Frontend Engineer (React/TypeScript)',
      descriptionPlain: 'We have an immediate opening on our product engineering team. You will lead UI development.'
    });
    const assessment = assessGhostJob(activeJob);
    expect(assessment.isEvergreen).toBe(false);
    expect(assessment.isStale).toBe(false);
    expect(assessment.isGhost).toBe(false);
    expect(assessment.score).toBe(0);
  });
});

describe('ghostJobDetector - Posting Age & Stale Requisition Analysis', () => {
  it('flags listings active for over 30 days as stale', () => {
    const staleJob = createMockJob({
      publishedAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString() // 35 days ago
    });
    const assessment = assessGhostJob(staleJob);
    expect(assessment.isStale).toBe(true);
    expect(assessment.isGhost).toBe(true);
    expect(assessment.ageDays).toBeGreaterThanOrEqual(34);
    expect(assessment.reasons.some(r => r.includes('> 30 days active'))).toBe(true);
  });

  it('increases ghost confidence score for listings active for over 60 and 90 days', () => {
    const veryStaleJob = createMockJob({
      publishedAt: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000).toISOString()
    });
    const assessment = assessGhostJob(veryStaleJob);
    expect(assessment.isStale).toBe(true);
    expect(assessment.score).toBeGreaterThanOrEqual(75);
    expect(assessment.reasons.some(r => r.includes('> 90 days active'))).toBe(true);
  });

  it('handles missing or invalid publishedAt dates gracefully', () => {
    const noDateJob = createMockJob({ publishedAt: 'invalid-date' });
    const assessment = assessGhostJob(noDateJob);
    expect(assessment.isStale).toBe(false);
    expect(assessment.ageDays).toBeUndefined();
  });
});

describe('ghostJobDetector - Integration with filterRemoteJobs', () => {
  const baseFilters: JobSearchFiltersState = {
    query: '',
    postedTime: 'any',
    region: 'any',
    sources: {
      ashby: true,
      greenhouse: true,
      lever: true,
      smartrecruiters: true,
      remotive: true,
      jobicy: true
    },
    minSalary: 0,
    hideApplied: false,
    hideClicked: false,
    hideGhostJobs: true,
    employmentType: 'all',
    contractDuration: 'all'
  };

  it('hides ghost & stale listings when hideGhostJobs is enabled', () => {
    const jobs: RemoteJob[] = [
      createMockJob({ id: 'active-1', title: 'React Developer' }),
      createMockJob({ id: 'stale-1', title: 'Python Developer', publishedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString() }),
      createMockJob({ id: 'evergreen-1', title: 'Talent Pool: Engineering' })
    ];

    const filtered = filterRemoteJobs({
      jobs,
      filters: { ...baseFilters, hideGhostJobs: true },
      kanbanRoles: []
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('active-1');
  });

  it('shows all listings including ghost & stale when hideGhostJobs is explicitly false', () => {
    const jobs: RemoteJob[] = [
      createMockJob({ id: 'active-1', title: 'React Developer' }),
      createMockJob({ id: 'stale-1', title: 'Python Developer', publishedAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString() }),
      createMockJob({ id: 'evergreen-1', title: 'Talent Pool: Engineering' })
    ];

    const filtered = filterRemoteJobs({
      jobs,
      filters: { ...baseFilters, hideGhostJobs: false },
      kanbanRoles: []
    });

    expect(filtered).toHaveLength(3);
  });
});
