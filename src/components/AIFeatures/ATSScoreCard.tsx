import React, { useState } from 'react';
import { Target, CheckCircle2, Plus, Sparkles, ChevronDown } from 'lucide-react';
import { LocalTailorOutput } from '../../utils/localAiEngine';
import { SmartSkillRecommendation, ATSDimensionScores } from '../../utils/atsDimensionScorer';
import { formatTechnologyName } from '../../utils/skillOntology';
import { useCV } from '../../context/CVContext';
import { ATSQualityChecklist } from './ATSQualityChecklist';

interface DimensionBarProps {
  label: string;
  weight: string;
  score: number;
  description: string;
  colorClass: string;
}

const DimensionBar: React.FC<DimensionBarProps> = ({
  label,
  weight,
  score,
  description,
  colorClass
}) => (
  <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2.5">
    <div className="flex items-center justify-between text-[11px] mb-1">
      <span className="font-semibold text-slate-200">
        {label} <span className="text-[10px] text-slate-400 font-normal">({weight})</span>
      </span>
      <span className="font-bold text-slate-200">{score}%</span>
    </div>
    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-1">
      <div
        className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
        style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
      />
    </div>
    <p className="text-[10px] text-slate-400 truncate">{description}</p>
  </div>
);

interface SkillRowProps {
  rec: SmartSkillRecommendation;
  isAdded: boolean;
  onAdd: (rec: SmartSkillRecommendation) => void;
}

const SkillRecommendationRow: React.FC<SkillRowProps> = ({ rec, isAdded, onAdd }) => (
  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950/70 border border-slate-800">
    <div className="flex items-center gap-2 min-w-0">
      <span className="text-xs font-semibold text-white truncate">
        {rec.formattedName}
      </span>
      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/60 truncate">
        {rec.targetCategoryName}
      </span>
      {rec.priority === 'high' && (
        <span className="text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.2 rounded bg-amber-950/80 text-amber-400 border border-amber-800/60 shrink-0">
          Core
        </span>
      )}
    </div>

    <button
      type="button"
      onClick={() => onAdd(rec)}
      disabled={isAdded}
      className={`text-xs px-2.5 py-1 rounded-md font-medium shrink-0 flex items-center gap-1 transition-all ${
        isAdded
          ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 cursor-default'
          : 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shadow-sm'
      }`}
    >
      {isAdded ? (
        <>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Added</span>
        </>
      ) : (
        <>
          <Plus className="w-3.5 h-3.5" />
          <span>Add to {rec.targetCategoryName.split(/[\s&]+/)[0]}</span>
        </>
      )}
    </button>
  </div>
);

interface MissingSkillsSectionProps {
  recommendedSkills: SmartSkillRecommendation[];
  missingKeywords: string[];
  addedSkills: Set<string>;
  onAdd: (rec: SmartSkillRecommendation) => void;
}

const MissingSkillsSection: React.FC<MissingSkillsSectionProps> = ({
  recommendedSkills,
  missingKeywords,
  addedSkills,
  onAdd
}) => {
  if (recommendedSkills.length > 0) {
    return (
      <div className="pt-2 border-t border-slate-800/80 space-y-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[10px] uppercase font-bold text-slate-300">
            Smart Skill Injection (1-Click Add into Competencies)
          </span>
        </div>
        <div className="space-y-1.5">
          {recommendedSkills.slice(0, 5).map(rec => (
            <SkillRecommendationRow
              key={rec.rawKeyword}
              rec={rec}
              isAdded={addedSkills.has(rec.rawKeyword)}
              onAdd={onAdd}
            />
          ))}
        </div>
      </div>
    );
  }

  if (missingKeywords.length === 0) return null;

  return (
    <div className="pt-2 border-t border-slate-800/80">
      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
        Job Keywords to Consider Adding:
      </span>
      <div className="flex flex-wrap gap-1">
        {missingKeywords.map((kw, idx) => (
          <span key={idx} className="text-[10px] bg-slate-800 text-slate-400 border border-slate-700 px-2 py-0.5 rounded">
            + {formatTechnologyName(kw)}
          </span>
        ))}
      </div>
    </div>
  );
};

const DimensionGrid: React.FC<{
  atsScore: number;
  matchedCount: number;
  dimensions?: ATSDimensionScores;
}> = ({ atsScore, matchedCount, dimensions }) => {
  const qAudit = dimensions?.qualityAudit;
  const impactDesc = qAudit
    ? `${qAudit.quantifiedBulletCount}/${qAudit.totalBulletCount} bullets quantified · active voice`
    : 'Quantified impact, active voice & brevity';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
      <DimensionBar
        label="Hard Skills & Tech"
        weight="35%"
        score={dimensions?.hardSkillsScore ?? atsScore}
        description={`${matchedCount} verified tech keywords`}
        colorClass="bg-sky-500"
      />
      <DimensionBar
        label="Impact & Writing"
        weight="25%"
        score={dimensions?.impactWritingScore ?? 75}
        description={impactDesc}
        colorClass="bg-amber-500"
      />
      <DimensionBar
        label="Scope & Architecture"
        weight="15%"
        score={dimensions?.scopeMethodologyScore ?? 85}
        description="Engineering methodologies & patterns"
        colorClass="bg-indigo-500"
      />
      <DimensionBar
        label="Seniority & Tenure Fit"
        weight="15%"
        score={dimensions?.seniorityTenureScore ?? 90}
        description={`${dimensions?.candidateTenureYears ?? 3} yrs candidate vs ${dimensions?.requiredTenureYears ?? 3}+ yrs required`}
        colorClass="bg-emerald-500"
      />
      <div className="sm:col-span-2">
        <DimensionBar
          label="ATS Sections & Parser Health"
          weight="10%"
          score={dimensions?.formattingHealthScore ?? 95}
          description="Contact info, essential sections, dates & skills"
          colorClass="bg-violet-500"
        />
      </div>
    </div>
  );
};

export const ATSScoreCard: React.FC<{ output: LocalTailorOutput }> = ({ output }) => {
  const { cvData, addSkill, addSkillToCategoryOrCreate } = useCV();
  const [addedSkills, setAddedSkills] = useState<Set<string>>(new Set());
  const [isExpanded, setIsExpanded] = useState(true);

  const { atsScore, dimensions, matchedKeywords, missingKeywords, recommendedSkills } = output.matchResult;

  const scoreColor = atsScore >= 80
    ? 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40'
    : 'text-amber-400 border-amber-500/40 bg-amber-950/40';

  const handleAddSkill = (rec: SmartSkillRecommendation) => {
    const targetCat = cvData.skillCategories.find(c =>
      (rec.targetCategoryId && c.id === rec.targetCategoryId) ||
      (c.categoryName.en || '').toLowerCase() === rec.targetCategoryName.toLowerCase()
    );

    if (targetCat) {
      addSkill(targetCat.id, rec.formattedName, [rec.targetCategoryName.toLowerCase()]);
    } else {
      addSkillToCategoryOrCreate(rec.targetCategoryName, rec.formattedName, [rec.targetCategoryName.toLowerCase()]);
    }

    setAddedSkills(prev => new Set(prev).add(rec.rawKeyword));
  };

  const recList = recommendedSkills || [];

  return (
    <details
      open={isExpanded}
      onToggle={(e) => setIsExpanded(e.currentTarget.open)}
      className="ats-disclosure group bg-slate-900 border border-slate-800 rounded-xl shadow-sm"
    >
      <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-2 p-4 cursor-pointer select-none rounded-xl hover:bg-slate-800/40 transition-colors">
        <div className="flex items-center gap-2 min-w-0">
          <ChevronDown
            className="w-4 h-4 text-slate-400 shrink-0 -rotate-90 group-open:rotate-0 transition-transform duration-200 motion-reduce:transition-none"
            aria-hidden="true"
          />
          <Target className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span className="text-xs font-bold text-white block truncate">Multi-Dimensional ATS Audit</span>
            <span className="text-[10px] text-slate-400 block truncate">
              {isExpanded ? 'Harmonized keyword, impact & ATS diagnostics' : 'Click to expand score breakdown & skill suggestions'}
            </span>
          </div>
        </div>
        <div className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${scoreColor}`}>
          {atsScore}% Overall Match
        </div>
      </summary>

      <div className="px-4 pb-4 space-y-4">
        <DimensionGrid
          atsScore={atsScore}
          matchedCount={matchedKeywords.length}
          dimensions={dimensions}
        />

        <ATSQualityChecklist audit={dimensions?.qualityAudit} />

        {matchedKeywords.length > 0 && (
          <div className="pt-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">
              Matched Skills & Harmonized Keywords ({matchedKeywords.length})
            </span>
            <div className="flex flex-wrap gap-1">
              {matchedKeywords.slice(0, 12).map((kw, idx) => (
                <span
                  key={idx}
                  className="text-[10px] bg-sky-950/80 text-sky-300 border border-sky-800/60 px-2 py-0.5 rounded font-medium"
                >
                  ✓ {formatTechnologyName(kw)}
                </span>
              ))}
            </div>
          </div>
        )}

        <MissingSkillsSection
          recommendedSkills={recList}
          missingKeywords={missingKeywords}
          addedSkills={addedSkills}
          onAdd={handleAddSkill}
        />
      </div>
    </details>
  );
};
