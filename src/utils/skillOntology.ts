import { containsWholeKeyword } from './textProcessing';

export interface DomainDefinition {
  id: string;
  label: string;
  keywords: string[];
}

export const DOMAIN_TAXONOMY: Record<string, DomainDefinition> = {
  testing: {
    id: 'testing',
    label: 'Testing & QA Automation',
    keywords: [
      'cypress', 'jest', 'vitest', 'playwright', 'selenium', 'junit', 'pytest',
      'e2e', 'end-to-end', 'unit test', 'integration test', 'qa', 'quality assurance',
      'test automation', 'tdd', 'bdd', 'test cases', 'manual testing',
      'automated testing', 'postman', 'appium', 'test runner', 'tester', 'test'
    ]
  },
  frontend: {
    id: 'frontend',
    label: 'Frontend Development',
    keywords: [
      'react', 'vue', 'angular', 'next.js', 'svelte', 'typescript', 'javascript',
      'html', 'html5', 'css', 'css3', 'tailwind', 'bootstrap', 'redux', 'zustand',
      'vite', 'webpack', 'ui', 'ux', 'responsive', 'frontend', 'front-end',
      'web application', 'web development', 'figma', 'storybook', 'sass', 'spa'
    ]
  },
  backend: {
    id: 'backend',
    label: 'Backend Engineering',
    keywords: [
      'java', 'spring', 'spring boot', 'c#', '.net', 'dotnet', 'python', 'django',
      'fastapi', 'node', 'node.js', 'express', 'nestjs', 'golang', 'go', 'rust',
      'php', 'laravel', 'ruby', 'rails', 'sql', 'postgresql', 'postgres', 'mysql',
      'mongodb', 'redis', 'elasticsearch', 'kafka', 'rabbitmq', 'microservices',
      'rest', 'rest api', 'graphql', 'grpc', 'backend', 'back-end', 'database'
    ]
  },
  devops: {
    id: 'devops',
    label: 'DevOps & Cloud Infrastructure',
    keywords: [
      'docker', 'kubernetes', 'k8s', 'terraform', 'aws', 'amazon web services',
      'gcp', 'google cloud', 'azure', 'ci/cd', 'github actions', 'gitlab ci',
      'jenkins', 'helm', 'ansible', 'linux', 'bash', 'shell', 'prometheus',
      'grafana', 'cloud', 'infrastructure'
    ]
  },
  ai_data: {
    id: 'ai_data',
    label: 'AI & Data Engineering',
    keywords: [
      'ai', 'artificial intelligence', 'machine learning', 'ml', 'llm', 'rag',
      'vector database', 'embeddings', 'langchain', 'pytorch', 'tensorflow',
      'pandas', 'numpy', 'scikit-learn', 'openai', 'nlp', 'data science',
      'etl', 'spark', 'data engineering'
    ]
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile Development',
    keywords: [
      'react native', 'flutter', 'ios', 'swift', 'android', 'kotlin', 'cross-platform', 'mobile'
    ]
  },
  management: {
    id: 'management',
    label: 'Technical Leadership',
    keywords: [
      'tech lead', 'team lead', 'engineering manager', 'lead', 'scrum', 'agile',
      'kanban', 'sprint', 'jira', 'mentoring', 'mentor', 'code review',
      'architecture', 'stakeholder'
    ]
  }
};

const CANONICAL_TECH_NAMES: Record<string, string> = {
  'c#': 'C#',
  '.net': '.NET',
  'dotnet': '.NET',
  'javascript': 'JavaScript',
  'typescript': 'TypeScript',
  'react': 'React',
  'react native': 'React Native',
  'next.js': 'Next.js',
  'vue': 'Vue.js',
  'node': 'Node.js',
  'node.js': 'Node.js',
  'express': 'Express',
  'nestjs': 'NestJS',
  'spring boot': 'Spring Boot',
  'spring': 'Spring',
  'postgresql': 'PostgreSQL',
  'postgres': 'PostgreSQL',
  'mysql': 'MySQL',
  'mongodb': 'MongoDB',
  'graphql': 'GraphQL',
  'rest': 'REST APIs',
  'rest api': 'REST APIs',
  'docker': 'Docker',
  'kubernetes': 'Kubernetes',
  'k8s': 'Kubernetes',
  'ci/cd': 'CI/CD',
  'github actions': 'GitHub Actions',
  'aws': 'AWS',
  'gcp': 'GCP',
  'azure': 'Azure',
  'cypress': 'Cypress',
  'jest': 'Jest',
  'vitest': 'Vitest',
  'playwright': 'Playwright',
  'selenium': 'Selenium',
  'junit': 'JUnit',
  'pytest': 'PyTest',
  'qa': 'QA',
  'e2e': 'E2E Testing',
  'tdd': 'TDD',
  'tailwind': 'Tailwind CSS',
  'tailwindcss': 'Tailwind CSS',
  'html': 'HTML5',
  'css': 'CSS3',
  'linux': 'Linux',
  'java': 'Java',
  'python': 'Python',
  'golang': 'Go',
  'rust': 'Rust',
  'ruby': 'Ruby',
  'rails': 'Rails',
  'ai': 'AI',
  'ml': 'ML',
  'llm': 'LLM',
  'rag': 'RAG',
  'nlp': 'NLP',
  'sql': 'SQL',
  'nosql': 'NoSQL',
  'ui': 'UI',
  'ux': 'UX',
  'api': 'API',
  'grpc': 'gRPC',
  'etl': 'ETL',
  'ios': 'iOS',
  'ssr': 'SSR',
  'pwa': 'PWA',
  'spa': 'SPA',
  'sre': 'SRE',
  'iac': 'IaC',
  'orm': 'ORM'
};

/**
 * Format raw technical keyword with standard industry capitalization
 */
export function formatTechnologyName(tech: string): string {
  const lower = tech.trim().toLowerCase();
  if (CANONICAL_TECH_NAMES[lower]) {
    return CANONICAL_TECH_NAMES[lower];
  }
  return tech
    .split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Find all matching ontology domains for a given skill or keyword
 */
export function getDomainsForSkill(skillName: string): string[] {
  const lower = skillName.trim().toLowerCase();
  const matchedDomains: string[] = [];

  Object.values(DOMAIN_TAXONOMY).forEach(domain => {
    const hasKeyword = domain.keywords.some(kw =>
      lower === kw || containsWholeKeyword(lower, kw)
    );
    if (hasKeyword) {
      matchedDomains.push(domain.id);
    }
  });

  return matchedDomains;
}

/**
 * Get human-readable label for a domain
 */
export function getDomainLabel(domainId: string): string {
  const domain = DOMAIN_TAXONOMY[domainId];
  if (!domain) return formatTechnologyName(domainId);
  return domain.label;
}

export const SKILL_SYNONYM_GROUPS: string[][] = [
  ['postgres', 'postgresql', 'pgsql'],
  ['k8s', 'kubernetes'],
  ['aws', 'amazon web services'],
  ['gcp', 'google cloud', 'google cloud platform'],
  ['azure', 'microsoft azure'],
  ['golang', 'go'],
  ['node', 'node.js', 'nodejs'],
  ['ts', 'typescript'],
  ['js', 'javascript'],
  ['react', 'reactjs', 'react.js'],
  ['vue', 'vuejs', 'vue.js'],
  ['angular', 'angularjs'],
  ['next', 'nextjs', 'next.js'],
  ['tailwind', 'tailwindcss', 'tailwind css'],
  ['ci/cd', 'cicd', 'continuous integration', 'continuous deployment'],
  ['qa', 'quality assurance', 'testing', 'software testing'],
  ['tdd', 'test driven development', 'test-driven development'],
  ['bdd', 'behavior driven development', 'behavior-driven development'],
  ['e2e', 'end-to-end', 'end to end'],
  ['rest', 'restful', 'rest api', 'restful api', 'restful apis'],
  ['graphql', 'gql'],
  ['mongo', 'mongodb'],
  ['elastic', 'elasticsearch'],
  ['docker', 'containerization', 'containers'],
  ['tf', 'terraform'],
  ['github actions', 'gh actions'],
  ['scrum', 'agile'],
  ['c#', 'csharp', 'c-sharp'],
  ['.net', 'dotnet', 'dot net'],
  ['ai', 'artificial intelligence'],
  ['ml', 'machine learning'],
  ['llm', 'llms', 'large language model', 'large language models'],
  ['nlp', 'natural language processing']
];

export function normalizeSkill(skill: string): string {
  return skill
    .toLowerCase()
    .trim()
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

const SYNONYM_LOOKUP: Map<string, Set<string>> = new Map();

SKILL_SYNONYM_GROUPS.forEach(group => {
  const allVariants = new Set<string>();
  group.forEach(alias => {
    allVariants.add(alias.toLowerCase().trim());
    allVariants.add(normalizeSkill(alias));
  });
  group.forEach(alias => {
    SYNONYM_LOOKUP.set(alias.toLowerCase().trim(), allVariants);
    SYNONYM_LOOKUP.set(normalizeSkill(alias), allVariants);
  });
});

export function areSkillsEquivalent(skillA: string, skillB: string): boolean {
  const aRaw = skillA.toLowerCase().trim();
  const bRaw = skillB.toLowerCase().trim();
  if (aRaw === bRaw) return true;

  const aNorm = normalizeSkill(skillA);
  const bNorm = normalizeSkill(skillB);
  if (aNorm === bNorm) return true;

  const group = SYNONYM_LOOKUP.get(aRaw) || SYNONYM_LOOKUP.get(aNorm);
  return Boolean(group && (group.has(bRaw) || group.has(bNorm)));
}

export function hasSkillOrSynonym(candidateSkills: string[], keyword: string): boolean {
  const kwRaw = keyword.toLowerCase().trim();
  const kwNorm = normalizeSkill(keyword);
  const group = SYNONYM_LOOKUP.get(kwRaw) || SYNONYM_LOOKUP.get(kwNorm);

  return candidateSkills.some(candidate => {
    const cRaw = candidate.toLowerCase().trim();
    if (cRaw === kwRaw) return true;

    const cNorm = normalizeSkill(candidate);
    if (cNorm === kwNorm) return true;

    if (group && (group.has(cRaw) || group.has(cNorm))) return true;

    if (kwRaw.length >= 4 && (cRaw.includes(kwRaw) || kwRaw.includes(cRaw))) {
      return true;
    }
    return false;
  });
}

export function textContainsSkillOrSynonym(text: string, keyword: string): boolean {
  if (!text || !keyword) return false;
  const kwRaw = keyword.toLowerCase().trim();
  const kwNorm = normalizeSkill(keyword);
  const group = SYNONYM_LOOKUP.get(kwRaw) || SYNONYM_LOOKUP.get(kwNorm);

  if (group) {
    for (const variant of group) {
      if (containsWholeKeyword(text, variant)) return true;
    }
    return false;
  }

  return containsWholeKeyword(text, kwRaw);
}

const DOMAIN_CATEGORY_CUES: Record<string, string[]> = {
  testing: ['testing', 'qa', 'quality', 'automation', 'test'],
  frontend: ['frontend', 'front-end', 'ui', 'ux', 'web', 'client'],
  backend: ['backend', 'back-end', 'server', 'api', 'apis', 'database', 'databases'],
  devops: ['devops', 'cloud', 'infrastructure', 'infra', 'platform', 'sre', 'ci/cd'],
  ai_data: ['ai', 'ml', 'artificial intelligence', 'machine learning', 'llm', 'data science', 'data engineering', 'analytics'],
  mobile: ['mobile', 'ios', 'android'],
  management: ['leadership', 'management', 'agile', 'scrum', 'architecture']
};

function matchesCategoryDomain(catName: string, domainId: string, domainLabel: string): boolean {
  if (!catName || !catName.trim()) return false;
  const lower = catName.toLowerCase().trim();
  const labelLower = domainLabel.toLowerCase().trim();
  if (lower === labelLower || lower === domainId) return true;

  const cues = DOMAIN_CATEGORY_CUES[domainId];
  if (cues) {
    return cues.some(cue => containsWholeKeyword(lower, cue));
  }

  return containsWholeKeyword(lower, domainId);
}

export interface TargetCategoryResult {
  categoryId?: string;
  categoryName: string;
}

export function resolveTargetCategoryName(
  skillName: string,
  existingCategories: Array<{ id: string; categoryName: { en?: string; cs?: string } }>
): TargetCategoryResult {
  const domains = getDomainsForSkill(skillName);
  const primaryDomain = domains[0];
  if (!primaryDomain) {
    return { categoryName: 'Technical Skills' };
  }
  const domainLabel = getDomainLabel(primaryDomain);

  const matchedCat = existingCategories.find(c => {
    const nameEn = c.categoryName.en || '';
    const nameCs = c.categoryName.cs || '';
    return matchesCategoryDomain(nameEn, primaryDomain, domainLabel) ||
           matchesCategoryDomain(nameCs, primaryDomain, domainLabel);
  });

  if (matchedCat) {
    return { categoryId: matchedCat.id, categoryName: matchedCat.categoryName.en || domainLabel };
  }

  if (existingCategories.length === 1) {
    return { categoryId: existingCategories[0].id, categoryName: existingCategories[0].categoryName.en || domainLabel };
  }

  return { categoryName: domainLabel };
}
