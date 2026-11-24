export interface SuggestCourse {
  code: string;
  title: string;
  department: string;
  prerequisites: string[];
  stats: { reviews: number; rating: number; difficulty: number; workload: number };
}

export interface Student { passed: string[]; planned: string[]; saved: string[]; department: string }
export type Reason = 'unlocks' | 'saved' | 'department' | 'wellRated';
export interface Suggestion { code: string; title: string; score: number; unlocks: number; reasons: Reason[] }

/**
 * A transparent, rule-based score, not machine learning. Only courses the student
 * can register for are considered, and each reason shown is a term in the score.
 */
export function suggest(courses: SuggestCourse[], student: Student, limit = 5): Suggestion[] {
  const passed = new Set(student.passed);
  const planned = new Set(student.planned);
  const saved = new Set(student.saved);

  const unlockCount = new Map<string, number>();
  for (const c of courses) for (const p of c.prerequisites) unlockCount.set(p, (unlockCount.get(p) ?? 0) + 1);

  return courses
    .filter((c) => !passed.has(c.code) && !planned.has(c.code) && c.prerequisites.every((p) => passed.has(p)))
    .map((c) => {
      const unlocks = unlockCount.get(c.code) ?? 0;
      const reasons: Reason[] = [];
      let score = 0;
      if (unlocks > 0) { score += 3 * Math.min(unlocks, 4); reasons.push('unlocks'); }
      if (saved.has(c.code)) { score += 4; reasons.push('saved'); }
      if (c.department === student.department) { score += 2; reasons.push('department'); }
      if (c.stats.reviews >= 2 && c.stats.rating >= 4) { score += 1; reasons.push('wellRated'); }
      return { code: c.code, title: c.title, score, unlocks, reasons };
    })
    .sort((a, b) => b.score - a.score || a.code.localeCompare(b.code))
    .slice(0, limit);
}
