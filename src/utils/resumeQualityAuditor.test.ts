import { describe, it, expect } from 'vitest';
import { auditResumeQuality, hasQuantifiedMetric } from './resumeQualityAuditor';
import { CVData, createEmptyCVData } from '../types/cv';

function buildSampleCV(bulletTexts: string[], summary = 'Senior Full-Stack Engineer building scalable cloud systems.'): CVData {
  const base = createEmptyCVData();
  return {
    ...base,
    profile: {
      ...base.profile,
      name: 'Alex Rivera',
      email: 'alex@example.com',
      linkedinUrl: 'https://linkedin.com/in/alexrivera',
      headline: { en: 'Senior Software Engineer' },
      summary: { en: summary }
    },
    experiences: [
      {
        id: 'exp-1',
        company: 'Acme Cloud',
        roleTitle: { en: 'Senior Engineer' },
        startDate: '2022-01',
        endDate: 'Present',
        tags: ['backend'],
        enabled: true,
        bullets: bulletTexts.map((t, i) => ({
          id: `b-${i}`,
          text: { en: t },
          tags: [],
          enabled: true
        }))
      }
    ],
    skillCategories: [
      {
        id: 'cat-1',
        categoryName: { en: 'Backend' },
        skills: [{ id: 's-1', name: 'Node.js', tags: ['backend'], enabled: true }]
      }
    ],
    education: [
      {
        id: 'edu-1',
        institution: 'State University',
        program: { en: 'B.S. Computer Science' },
        dates: '2016 - 2020',
        enabled: true
      }
    ]
  };
}

describe('hasQuantifiedMetric', () => {
  it('recognizes numeric digits, percentages, currency, and latency', () => {
    expect(hasQuantifiedMetric('Reduced API p99 latency by 42% across core endpoints')).toBe(true);
    expect(hasQuantifiedMetric('Saved $120k annually by optimizing cloud compute clusters')).toBe(true);
    expect(hasQuantifiedMetric('Led a team of 8 engineers to ship 3 major releases')).toBe(true);
  });

  it('ignores spelled-out numbers and standalone calendar years', () => {
    expect(hasQuantifiedMetric('Managed twelve microservices and improved reliability')).toBe(false);
    expect(hasQuantifiedMetric('Migrated legacy monolith in 2024 to modern services')).toBe(false);
  });
});

describe('auditResumeQuality - Enhancv-style Content, Style & Sections Checks', () => {
  it('passes all 6 checks on a strong, quantified, varied, concise resume', () => {
    const cv = buildSampleCV([
      'Architected event-driven billing pipeline handling 50k transactions/day with 99.95% uptime',
      'Reduced PostgreSQL query latency by 62% through composite indexing and query refactoring',
      'Spearheaded migration to Kubernetes across 14 services, cutting infra spend by $85k/year',
      'Mentored 5 junior engineers through structured code reviews and pairing sessions'
    ]);

    const audit = auditResumeQuality(cv);
    expect(audit.quantifiedBulletCount).toBe(4);
    expect(audit.totalBulletCount).toBe(4);
    expect(audit.impactWritingScore).toBeGreaterThanOrEqual(90);
    expect(audit.sectionsHealthScore).toBe(100);
    expect(audit.checks.every(c => c.status === 'pass')).toBe(true);
  });

  it('flags unquantified bullets, weak openers, repeated verbs, buzzwords, and overly long bullets', () => {
    const longWallOfText =
      'Developed an extremely large and complex enterprise distributed microservice platform ' +
      'with numerous internal components, reporting dashboards, integrations, webhooks, and custom ' +
      'tooling across multiple teams over several quarters without measurable targets.';

    const cv = buildSampleCV(
      [
        'Developed backend services for internal dashboard tools',
        'Developed frontend views for administrative reporting screens',
        'Developed deployment scripts for staging environments',
        'Responsible for maintaining documentation and helping with bug triage',
        longWallOfText
      ],
      'Passionate rockstar ninja with synergy and a proven track record.'
    );

    const audit = auditResumeQuality(cv);
    const byId = Object.fromEntries(audit.checks.map(c => [c.id, c]));

    expect(byId.quantifying_impact.status).toBe('fail');
    expect(byId.quantifying_impact.details.length).toBeGreaterThan(0);

    expect(byId.active_voice.status).not.toBe('pass');
    expect(byId.active_voice.details[0]).toContain('Responsible for');

    expect(byId.repetition.status).not.toBe('pass');
    expect(byId.repetition.details[0]).toContain('"Developed" used 4x');

    expect(byId.buzzwords.status).toBe('fail');
    expect(byId.buzzwords.details.length).toBeGreaterThanOrEqual(3);

    expect(byId.bullet_brevity.status).not.toBe('pass');
    expect(byId.bullet_brevity.details[0]).toContain('Too long');
  });

  it('flags missing essential ATS sections and contact fields', () => {
    const cv = createEmptyCVData();
    const audit = auditResumeQuality(cv);
    const sections = audit.checks.find(c => c.id === 'essential_sections');

    expect(sections?.status).toBe('fail');
    expect(sections?.details).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Valid email'),
        expect.stringContaining('Education')
      ])
    );
  });
});
