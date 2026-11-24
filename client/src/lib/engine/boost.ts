import { Attempt, byDate, countedAttempts, exactOf, gpaOf, GRADE_POINTS, isLetter, LetterGrade, semesterIndex, semesterName, Sums } from './grades';

export type Kind = 'retake' | 'repeat';
export type Allowed = 'yes' | 'permission' | 'no';
export type Why = 'repeatedOnce' | 'pastWindow' | 'thirdRetake' | null;

export interface Candidate {
  attempt: Attempt;
  kind: Kind;
  allowed: Allowed;
  why: Why;
  firstSemester: string;
  lastChance: string | null;
  gain: number;
}

const tenths = (g: LetterGrade) => Math.round(GRADE_POINTS[g] * 10);
const hundredths = (c: number) => Math.round(c * 100);
const passed = (a: Attempt) => a.grade !== 'F' && a.grade !== 'I' && a.grade !== 'W';

export function candidates(attempts: Attempt[], next: string, hope: LetterGrade = 'A'): Candidate[] {
  const counted = countedAttempts(attempts);
  const out: Candidate[] = [];
  for (const now of counted.values()) {
    if (!isLetter(now.grade) || now.credits <= 0 || GRADE_POINTS[now.grade] >= GRADE_POINTS[hope]) continue;
    const history = attempts.filter((a) => a.code === now.code).sort(byDate);
    const first = history[0].semester;
    const gain = (tenths(hope) - tenths(now.grade)) * hundredths(now.credits);

    if (now.grade === 'F') {
      const firstF = history.findIndex((a) => a.grade === 'F');
      const used = history.length - 1 - firstF;
      out.push({ attempt: now, kind: 'retake', allowed: used < 2 ? 'yes' : 'permission', why: used < 2 ? null : 'thirdRetake', firstSemester: first, lastChance: null, gain });
      continue;
    }

    const passes = history.filter(passed).length;
    const lastChance = semesterName(semesterIndex(first) + 2);
    if (passes > 1) {
      out.push({ attempt: now, kind: 'repeat', allowed: 'no', why: 'repeatedOnce', firstSemester: first, lastChance: null, gain });
      continue;
    }
    const inTime = semesterIndex(next) - semesterIndex(first) <= 2;
    out.push({
      attempt: now,
      kind: 'repeat',
      allowed: inTime ? 'yes' : 'permission',
      why: inTime ? null : 'pastWindow',
      firstSemester: first,
      lastChance: inTime ? lastChance : null,
      gain,
    });
  }
  return out.sort((a, b) => b.gain - a.gain || GRADE_POINTS[a.attempt.grade as LetterGrade] - GRADE_POINTS[b.attempt.grade as LetterGrade] || a.attempt.code.localeCompare(b.attempt.code));
}

export interface Plan {
  chosen: Candidate[];
  cgpa: number | null;
  exact: number | null;
  steps: { count: number; cgpa: number | null }[];
}

export function bestPlan(sums: Sums, pool: Candidate[], count: number): Plan {
  const chosen = pool.slice(0, Math.max(0, count));
  const steps: Plan['steps'] = [];
  let points = sums.points;
  chosen.forEach((c, i) => {
    points += c.gain;
    steps.push({ count: i + 1, cgpa: gpaOf({ points, credits: sums.credits }) });
  });
  const after = { points, credits: sums.credits };
  return { chosen, cgpa: gpaOf(after), exact: exactOf(after), steps };
}

/**
 * The set of courses that adds the most grade points within a credit budget.
 * This is 0/1 knapsack: taking the biggest gains first can waste credits, for
 * example two 3 credit courses can beat one 4 credit course in a 6 credit budget.
 * Time and memory are O(courses x budget), with credits in units of 0.5.
 */
export function bestWithinCredits(sums: Sums, pool: Candidate[], budget: number): Plan {
  const units = (credits: number) => Math.ceil(credits * 2 - 1e-9);
  const room = Math.max(0, Math.floor(budget * 2 + 1e-9));
  const items = pool.filter((c) => c.gain > 0 && c.attempt.credits > 0 && units(c.attempt.credits) <= room);

  // best[i][w]: the most points using the first i courses and at most w units
  const best: number[][] = [new Array(room + 1).fill(0)];
  items.forEach((c, i) => {
    const size = units(c.attempt.credits);
    best.push(best[i].map((skip, w) => (w >= size ? Math.max(skip, best[i][w - size] + c.gain) : skip)));
  });

  const chosen: Candidate[] = [];
  let w = room;
  for (let i = items.length; i > 0; i--) {
    if (best[i][w] !== best[i - 1][w]) {
      chosen.unshift(items[i - 1]);
      w -= units(items[i - 1].attempt.credits);
    }
  }
  const steps: Plan['steps'] = [];
  let points = sums.points;
  chosen.forEach((c, i) => {
    points += c.gain;
    steps.push({ count: i + 1, cgpa: gpaOf({ points, credits: sums.credits }) });
  });
  const after = { points, credits: sums.credits };
  return { chosen, cgpa: gpaOf(after), exact: exactOf(after), steps };
}

export function scenarios(sums: Sums, all: Candidate[], count: number) {
  return {
    retakes: bestPlan(sums, all.filter((c) => c.kind === 'retake' && c.allowed === 'yes'), count),
    rules: bestPlan(sums, all.filter((c) => c.allowed === 'yes'), count),
    permission: bestPlan(sums, all.filter((c) => c.allowed !== 'no'), count),
  };
}

// a repeat counts the latest grade even when it is lower, so the gain can be negative
export const gainFor = (attempt: Attempt, grade: LetterGrade) =>
  (tenths(grade) - tenths(attempt.grade as LetterGrade)) * hundredths(attempt.credits);

export const cgpaWithGains = (sums: Sums, gains: number[]) => {
  const after = { points: sums.points + gains.reduce((n, g) => n + g, 0), credits: sums.credits };
  return { cgpa: gpaOf(after), exact: exactOf(after) };
};
