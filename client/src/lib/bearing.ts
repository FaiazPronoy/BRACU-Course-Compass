export type Bearing = 'due' | 'courses' | 'plan' | 'progress';

export const DEGREES: Record<Bearing, number> = { due: 0, courses: 90, plan: 180, progress: 270 };

export interface Signals {
  overdue: number; // tasks past their deadline
  dueSoon: number; // tasks and events in the next 3 days
  missing: number; // planned courses with a prerequisite not met
  planned: number; // courses in the semester plan
  courses: number; // courses saved or planned
  cgpa: number | null;
}

/**
 * Which way the dashboard compass points: the area that most needs attention.
 * The order is the priority. Late work comes first because it cannot wait, then
 * academic standing, then a plan that would fail at registration.
 */
export function bearingOf(s: Signals): Bearing {
  if (s.overdue > 0) return 'due';
  if (s.cgpa !== null && s.cgpa < 2) return 'progress';
  if (s.missing > 0) return 'plan';
  if (s.dueSoon > 0) return 'due';
  if (s.courses === 0) return 'courses';
  if (s.planned === 0) return 'plan';
  return 'due';
}
