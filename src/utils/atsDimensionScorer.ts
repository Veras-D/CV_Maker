import { CVData } from '../types/cv';
import { estimateCareerYears } from './summarySynthesizer';
import {
  formatTechnologyName,
  resolveTargetCategoryName,
  DOMAIN_TAXONOMY,
  TargetCategoryResult
} from './skillOntology';
import { auditResumeQuality, ResumeQualityAudit } from './resumeQualityAuditor';

export interface ATSDimensionScores {
  hardSkillsScore: number;
  impactWritingScore: number;
  scopeMethodologyScore: number;
  seniorityTenureScore: number;
  formattingHealthScore: number;
  candidateTenureYears: number;
  requiredTenureYears: number;
  qualityAudit: ResumeQualityAudit;
}

export interface SmartSkillRecommendation {
  rawKeyword: string;
  formattedName: string;
  targetCategoryId?: string;
  targetCategoryName: string;
  priority: 'high' | 'secondary';
  reason: string;
}

export interface CalculateAtsDimensionsParams {
  jobTitle: string;
  jobDescription: string;
  matchedTags: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  cvData: CVData;
}

export interface CalculateAtsDimensionsResult {
  atsScore: number;
  dimensions: ATSDimensionScores;
  recommendedSkills: SmartSkillRecommendation[];
}

const METHODOLOGY_KEYWORDS = [
  'microservices', 'architecture', 'agile', 'scrum', 'ci/cd',
  'code review', 'tdd', 'system design', 'rest', 'api',
  'lead', 'mentoring', 'cross-functional', 'scalability',
  'performance', 'distributed systems', 'devops', 'automation'
];

export function extractRequiredYears(jobTitle: string, jobDescription: string): number {
  const titleLower = jobTitle.toLowerCase();
  if (/(?:principal|staff|director|head of)\b/.test(titleLower)) return 8;
  if (/(?:lead|senior|sr\.?)\b/.test(titleLower)) return 5;
  if (/(?:mid|intermediate)\b/.test(titleLower)) return 3;
  if (/(?:junior|jr\.?|intern|entry|associate)\b/.test(titleLower)) return 1;

  const match = /(\d+)\+?\s*(?:-\s*\d+\s*)?(?:years|yrs|year)(?:\s+of)?(?:\s+experience)?/i.exec(jobDescription);
  if (match && match[1]) {
    const parsed = parseInt(match[1], 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 15) {
      return parsed;
    }
  }

  return 3;
}

function calculateHardSkillsScore(matchedCount: number, missingCount: number): number {
  const total = matchedCount + missingCount;
  if (total === 0) return 85;
  const ratio = matchedCount / total;
  return Math.min(100, Math.max(35, Math.round(ratio * 100)));
}

function calculateSeniorityFit(candidateYears: number, requiredYears: number): number {
  if (candidateYears >= requiredYears) {
    return candidateYears > requiredYears + 6 ? 95 : 100;
  }
  return Math.min(95, Math.max(40, Math.round((candidateYears / requiredYears) * 100)));
}

function calculateScopeScore(jdText: string, cvData: CVData): number {
  const jdLower = jdText.toLowerCase();
  const jdMethodologies = METHODOLOGY_KEYWORDS.filter(m => jdLower.includes(m));
  if (jdMethodologies.length === 0) return 85;

  const cvText = [
    cvData.profile?.headline?.en,
    cvData.profile?.summary?.en,
    ...cvData.experiences.flatMap(e => [
      e.roleTitle.en || '',
      ...(e.tags || []),
      ...e.bullets.map(b => b.text.en || '')
    ])
  ].filter(Boolean).join(' ').toLowerCase();

  const matched = jdMethodologies.filter(m => cvText.includes(m)).length;
  return Math.min(100, Math.max(40, Math.round((matched / jdMethodologies.length) * 100)));
}

function evaluateSkillPriority(
  kwLower: string,
  titleLower: string,
  primaryTagKeywords: string[]
): 'high' | 'secondary' {
  if (titleLower.includes(kwLower)) return 'high';
  if (primaryTagKeywords.some(ptk => ptk === kwLower || kwLower.includes(ptk))) return 'high';
  return 'secondary';
}

export function buildSmartSkillRecommendations(
  missingKeywords: string[],
  cvData: CVData,
  jobTitle = '',
  matchedTags: string[] = []
): SmartSkillRecommendation[] {
  const titleLower = jobTitle.toLowerCase();
  const primaryDomain = matchedTags[0] || 'backend';
  const domainKeywords = DOMAIN_TAXONOMY[primaryDomain]?.keywords || [];

  const recommendations = missingKeywords.map(kw => {
    const kwLower = kw.toLowerCase().trim();
    const priority = evaluateSkillPriority(kwLower, titleLower, domainKeywords);
    const target: TargetCategoryResult = resolveTargetCategoryName(kw, cvData.skillCategories);

    return {
      rawKeyword: kw,
      formattedName: formatTechnologyName(kw),
      targetCategoryId: target.categoryId,
      targetCategoryName: target.categoryName,
      priority,
      reason: priority === 'high' ? 'Core requirement for role' : 'Complementary technical skill'
    };
  });

  return recommendations.sort((a, b) => {
    if (a.priority === 'high' && b.priority !== 'high') return -1;
    if (a.priority !== 'high' && b.priority === 'high') return 1;
    return a.formattedName.localeCompare(b.formattedName);
  });
}

export function calculateAtsDimensions(params: CalculateAtsDimensionsParams): CalculateAtsDimensionsResult {
  const { jobTitle, jobDescription, matchedTags, matchedKeywords, missingKeywords, cvData } = params;

  const hardSkillsScore = calculateHardSkillsScore(matchedKeywords.length, missingKeywords.length);
  const scopeMethodologyScore = calculateScopeScore(`${jobTitle} ${jobDescription}`, cvData);

  const candidateTenureYears = estimateCareerYears(cvData);
  const requiredTenureYears = extractRequiredYears(jobTitle, jobDescription);
  const seniorityTenureScore = calculateSeniorityFit(candidateTenureYears, requiredTenureYears);

  const qualityAudit = auditResumeQuality(cvData);
  const impactWritingScore = qualityAudit.impactWritingScore;
  const formattingHealthScore = qualityAudit.sectionsHealthScore;

  const weightedScore = Math.round(
    hardSkillsScore * 0.35 +
    impactWritingScore * 0.25 +
    scopeMethodologyScore * 0.15 +
    seniorityTenureScore * 0.15 +
    formattingHealthScore * 0.10
  );
  const atsScore = Math.min(99, Math.max(35, weightedScore));

  const dimensions: ATSDimensionScores = {
    hardSkillsScore,
    impactWritingScore,
    scopeMethodologyScore,
    seniorityTenureScore,
    formattingHealthScore,
    candidateTenureYears,
    requiredTenureYears,
    qualityAudit
  };

  const recommendedSkills = buildSmartSkillRecommendations(
    missingKeywords,
    cvData,
    jobTitle,
    matchedTags
  );

  return { atsScore, dimensions, recommendedSkills };
}
