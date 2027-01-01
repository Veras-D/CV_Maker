import { describe, it, expect } from 'vitest';
import {
  areSkillsEquivalent,
  hasSkillOrSynonym,
  resolveTargetCategoryName,
  getDomainsForSkill,
  formatTechnologyName
} from './skillOntology';
import {
  extractRequiredYears,
  calculateAtsDimensions,
  buildSmartSkillRecommendations
} from './atsDimensionScorer';
import { performHybridSemanticMatch } from './semanticSearch';
import { CVData, createEmptyCVData } from '../types/cv';

function createTestCV(): CVData {
  const base = createEmptyCVData();
  return {
    ...base,
    profile: {
      ...base.profile,
      name: 'Jane Developer',
      email: 'jane.dev@example.com',
      headline: { en: 'Senior Full Stack Engineer' },
      summary: { en: 'Experienced engineer with 5+ years of building distributed web applications.' }
    },
    experiences: [
      {
        id: 'exp-1',
        company: 'Cloud Corp',
        roleTitle: { en: 'Senior Software Engineer' },
        startDate: '2021-01',
        endDate: 'Present',
        tags: ['backend', 'typescript'],
        enabled: true,
        bullets: [
          { id: 'b1-1', text: { en: 'Architected microservices using Node.js and Postgres' }, tags: ['backend'], enabled: true },
          { id: 'b1-2', text: { en: 'Streamlined CI/CD deployment with K8s and Docker' }, tags: ['devops'], enabled: true }
        ]
      },
      {
        id: 'exp-2',
        company: 'Tech Start',
        roleTitle: { en: 'Software Engineer' },
        startDate: '2019-01',
        endDate: '2020-12',
        tags: ['frontend', 'react'],
        enabled: true,
        bullets: [
          { id: 'b2-1', text: { en: 'Built responsive web apps with React and TypeScript' }, tags: ['frontend'], enabled: true },
          { id: 'b2-2', text: { en: 'Implemented automated end-to-end testing with Jest' }, tags: ['testing'], enabled: true }
        ]
      }
    ],
    skillCategories: [
      {
        id: 'cat-frontend',
        categoryName: { en: 'Frontend Development' },
        skills: [
          { id: 's-react', name: 'React', tags: ['frontend'], enabled: true },
          { id: 's-ts', name: 'TypeScript', tags: ['frontend'], enabled: true }
        ]
      },
      {
        id: 'cat-backend',
        categoryName: { en: 'Backend Engineering' },
        skills: [
          { id: 's-node', name: 'Node.js', tags: ['backend'], enabled: true },
          { id: 's-pg', name: 'Postgres', tags: ['backend'], enabled: true },
          { id: 's-go', name: 'Go', tags: ['backend'], enabled: true }
        ]
      },
      {
        id: 'cat-devops',
        categoryName: { en: 'DevOps & Cloud' },
        skills: [
          { id: 's-k8s', name: 'K8s', tags: ['devops'], enabled: true },
          { id: 's-docker', name: 'Docker', tags: ['devops'], enabled: true }
        ]
      }
    ]
  };
}

describe('Synonym & Duplicate Harmonization', () => {
  it('correctly identifies technical synonyms across aliases', () => {
    expect(areSkillsEquivalent('postgres', 'postgresql')).toBe(true);
    expect(areSkillsEquivalent('PostgreSQL', 'pgsql')).toBe(true);
    expect(areSkillsEquivalent('k8s', 'kubernetes')).toBe(true);
    expect(areSkillsEquivalent('AWS', 'amazon web services')).toBe(true);
    expect(areSkillsEquivalent('gcp', 'google cloud')).toBe(true);
    expect(areSkillsEquivalent('golang', 'go')).toBe(true);
    expect(areSkillsEquivalent('Node', 'node.js')).toBe(true);
    expect(areSkillsEquivalent('TS', 'typescript')).toBe(true);
    expect(areSkillsEquivalent('react', 'reactjs')).toBe(true);
    expect(areSkillsEquivalent('ci/cd', 'continuous integration')).toBe(true);
  });

  it('guarantees that Golang and CI/CD are strictly independent and never equated', () => {
    expect(areSkillsEquivalent('golang', 'ci/cd')).toBe(false);
    expect(areSkillsEquivalent('go', 'continuous integration')).toBe(false);
  });

  it('recognizes candidate skills through synonyms with hasSkillOrSynonym', () => {
    const candidateSkills = ['postgres', 'k8s', 'go', 'node.js', 'react'];

    // Postgres should match postgresql
    expect(hasSkillOrSynonym(candidateSkills, 'postgresql')).toBe(true);
    // K8s should match kubernetes
    expect(hasSkillOrSynonym(candidateSkills, 'kubernetes')).toBe(true);
    // Go should match golang
    expect(hasSkillOrSynonym(candidateSkills, 'golang')).toBe(true);
    // Unrelated should return false
    expect(hasSkillOrSynonym(candidateSkills, 'ruby')).toBe(false);
  });
});

describe('Smart Category Routing', () => {
  it('routes missing technical skills to the appropriate existing category', () => {
    const cvData = createTestCV();

    const devopsSkill = resolveTargetCategoryName('terraform', cvData.skillCategories);
    expect(devopsSkill.categoryId).toBe('cat-devops');
    expect(devopsSkill.categoryName).toBe('DevOps & Cloud');

    const backendSkill = resolveTargetCategoryName('graphql', cvData.skillCategories);
    expect(backendSkill.categoryId).toBe('cat-backend');
    expect(backendSkill.categoryName).toBe('Backend Engineering');

    const frontendSkill = resolveTargetCategoryName('vue', cvData.skillCategories);
    expect(frontendSkill.categoryId).toBe('cat-frontend');
    expect(frontendSkill.categoryName).toBe('Frontend Development');
  });
});

describe('Seniority & Tenure Fit Parsing', () => {
  it('extracts required years of experience from job title and description', () => {
    expect(extractRequiredYears('Principal Distributed Systems Engineer', '')).toBe(8);
    expect(extractRequiredYears('Senior Backend Engineer', '')).toBe(5);
    expect(extractRequiredYears('Mid-Level Frontend Developer', '')).toBe(3);
    expect(extractRequiredYears('Junior Software Engineer', '')).toBe(1);
    expect(extractRequiredYears('Software Engineer', 'Requires at least 7+ years of experience with Python')).toBe(7);
  });
});

describe('Multi-Dimensional ATS Scoring & Recommendations', () => {
  it('calculates 4 distinct scoring dimensions and weighted ATS score', () => {
    const cvData = createTestCV();
    const result = calculateAtsDimensions({
      jobTitle: 'Senior Cloud Backend Engineer',
      jobDescription: 'Seeking an engineer with microservices, architecture, agile, node.js, postgresql, and kubernetes.',
      matchedTags: ['backend', 'devops'],
      matchedKeywords: ['node.js', 'postgresql', 'kubernetes'],
      missingKeywords: ['graphql', 'terraform'],
      cvData
    });

    expect(result.dimensions.hardSkillsScore).toBeGreaterThan(0);
    expect(result.dimensions.scopeMethodologyScore).toBeGreaterThan(0);
    expect(result.dimensions.seniorityTenureScore).toBeGreaterThan(0);
    expect(result.dimensions.formattingHealthScore).toBeGreaterThan(0);

    // Score must be weighted combination within valid bounds
    expect(result.atsScore).toBeGreaterThanOrEqual(35);
    expect(result.atsScore).toBeLessThanOrEqual(99);

    // Recommended skills must have target categories and priorities
    expect(result.recommendedSkills.length).toBe(2);
    const terraformRec = result.recommendedSkills.find(r => r.rawKeyword === 'terraform');
    expect(terraformRec).toBeDefined();
    expect(terraformRec?.targetCategoryName).toBe('DevOps & Cloud');
  });

  it('prioritizes core skills mentioned in job title as high priority', () => {
    const cvData = createTestCV();
    const recs = buildSmartSkillRecommendations(
      ['graphql', 'terraform'],
      cvData,
      'Senior GraphQL Developer',
      ['backend']
    );

    expect(recs[0].rawKeyword).toBe('graphql');
    expect(recs[0].priority).toBe('high');
    expect(recs[0].reason).toContain('Core requirement');
  });
});

describe('performHybridSemanticMatch - End-to-End Automatic Synonym Harmonization', () => {
  it('automatically recognizes synonyms without user intervention and awards full credit', () => {
    const cvData = createTestCV();

    // Job asks for PostgreSQL and Kubernetes, but CV has Postgres and K8s
    const result = performHybridSemanticMatch({
      jobTitle: 'Senior Backend Engineer',
      companyName: 'CloudScale',
      jobDescription: 'Looking for a Senior Backend Engineer experienced in PostgreSQL, Kubernetes, and Golang.',
      cvData
    });

    // Synonym harmonization: PostgreSQL, Kubernetes, and Golang should match because CV has Postgres, K8s, and Go
    expect(result.matchedKeywords).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/postgresql/i),
        expect.stringMatching(/kubernetes/i),
        expect.stringMatching(/golang/i)
      ])
    );

    // None of these synonyms should appear in missing keywords!
    expect(result.missingKeywords).not.toContain('postgresql');
    expect(result.missingKeywords).not.toContain('kubernetes');
    expect(result.missingKeywords).not.toContain('golang');

    // Multi-dimensional breakdown should be populated
    expect(result.dimensions).toBeDefined();
    expect(result.dimensions?.hardSkillsScore).toBeGreaterThanOrEqual(80);
  });

  it('never leaks prose words, contraction fragments, or hyphenated fragments across repeated tailoring runs', () => {
    const cvData = createTestCV();
    const proseJD = `
      We're looking for a Senior Backend Engineer based in North America.
      You'll design reliable, complex, high-scale systems and improve release process efficiency.
      Key areas include change management, code review, PostgreSQL, Docker, and Artificial Intelligence.
    `;

    // Run twice to catch knowledgeGraph learning pollution between runs
    performHybridSemanticMatch({
      jobTitle: 'Senior Backend Engineer',
      companyName: 'GlobalTech',
      jobDescription: proseJD,
      cvData
    });

    const secondRun = performHybridSemanticMatch({
      jobTitle: 'Senior Backend Engineer',
      companyName: 'GlobalTech',
      jobDescription: proseJD,
      cvData
    });

    const allKeywords = [
      ...secondRun.matchedKeywords,
      ...secondRun.missingKeywords,
      ...(secondRun.recommendedSkills || []).map(r => r.rawKeyword)
    ].map(k => k.toLowerCase());

    const forbiddenProse = [
      're', 'll', 'as', 'high-', 'america', 'areas', 'based',
      'change', 'complex', 'reliable', 'process', 'efficiency', 'release', 'review'
    ];
    forbiddenProse.forEach(word => {
      expect(allKeywords).not.toContain(word);
    });

    // Real technical skills should still be extracted accurately
    expect(secondRun.matchedKeywords.map(k => k.toLowerCase())).toEqual(
      expect.arrayContaining(['postgresql', 'docker'])
    );
    expect(secondRun.missingKeywords.map(k => k.toLowerCase())).toContain('artificial intelligence');
  });

  it('does not route Artificial Intelligence into Backend & Databases via substring match on "data"', () => {
    const categories = [
      { id: 'cat-fe', categoryName: { en: 'Frontend' } },
      { id: 'cat-be', categoryName: { en: 'Backend & Databases' } },
      { id: 'cat-ops', categoryName: { en: 'DevOps & Cloud' } }
    ];

    const resolved = resolveTargetCategoryName('artificial intelligence', categories);
    expect(resolved.categoryId).toBeUndefined();
    expect(resolved.categoryName).toBe('AI & Data Engineering');
  });

  it('uses word-boundary matching so short keywords like ai or go do not match inside unrelated words', () => {
    const cvData = createEmptyCVData();
    cvData.profile.email = 'jane@example.com';
    cvData.profile.summary = { en: 'Built good email templates and maintained daily reports.' };
    cvData.experiences = [
      {
        id: 'e1',
        company: 'Acme',
        roleTitle: { en: 'Developer' },
        startDate: '2022-01',
        endDate: 'Present',
        tags: [],
        enabled: true,
        bullets: [
          { id: 'b1', text: { en: 'Maintained good email delivery pipelines' }, tags: [], enabled: true }
        ]
      }
    ];

    const result = performHybridSemanticMatch({
      jobTitle: 'Backend AI & Go Engineer',
      companyName: 'TechCo',
      jobDescription: 'Requirements: Production experience with Go and AI systems.',
      cvData
    });

    // "email"/"maintained" must NOT match "ai", and "good" must NOT match "go"
    expect(result.matchedKeywords.map(k => k.toLowerCase())).not.toContain('ai');
    expect(result.matchedKeywords.map(k => k.toLowerCase())).not.toContain('go');
    expect(result.missingKeywords.map(k => k.toLowerCase())).toEqual(
      expect.arrayContaining(['ai', 'go'])
    );
  });

  it('does not extract "less" from English prose or "recruiting" from HR boilerplate on engineering JDs', () => {
    const cvData = createTestCV();
    const result = performHybridSemanticMatch({
      jobTitle: 'Senior Backend Engineer',
      companyName: 'RailsCo',
      jobDescription: `
        Requirements: Strong Ruby, Rails, Python, and PostgreSQL skills.
        We want engineers who spend less time on boilerplate and focus on reliability.
        Our recruiting team reviews every application and responds within a week.
      `,
      cvData
    });

    const allKeywords = [
      ...result.matchedKeywords,
      ...result.missingKeywords,
      ...(result.recommendedSkills || []).map(r => r.rawKeyword)
    ].map(k => k.toLowerCase());

    expect(allKeywords).not.toContain('less');
    expect(allKeywords).not.toContain('recruiting');
    expect(result.missingKeywords.map(k => k.toLowerCase())).toEqual(
      expect.arrayContaining(['ruby', 'rails'])
    );
  });

  it('uses whole-word matching in getDomainsForSkill so "recruiting" never matches "ui" and "rails" never matches "ai"', () => {
    expect(getDomainsForSkill('recruiting')).not.toContain('frontend');
    expect(getDomainsForSkill('rails')).toEqual(['backend']);
    expect(getDomainsForSkill('html')).toEqual(['frontend']);
  });

  it('harmonizes AI with Artificial Intelligence and formats acronyms cleanly', () => {
    expect(areSkillsEquivalent('ai', 'artificial intelligence')).toBe(true);
    expect(formatTechnologyName('ai')).toBe('AI');
    expect(formatTechnologyName('ml')).toBe('ML');

    const cvData = createTestCV();
    cvData.skillCategories.push({
      id: 'cat-ai',
      categoryName: { en: 'AI & ML' },
      skills: [{ id: 's-ai', name: 'AI', tags: ['ai_data'], enabled: true }]
    });

    const result = performHybridSemanticMatch({
      jobTitle: 'Senior Backend & AI Engineer',
      companyName: 'NeuralTech',
      jobDescription: 'Requirements: Python, PostgreSQL, AI, and Artificial Intelligence experience.',
      cvData
    });

    expect(result.missingKeywords.map(k => k.toLowerCase())).not.toContain('artificial intelligence');
  });
});
