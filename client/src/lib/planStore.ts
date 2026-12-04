/**
 * Where a plan lives: on the account when signed in, in this browser when not.
 * Both sides give back the same Plan shape, so the planner page does not care which.
 */
import api from './api';
import { Grade, semesterIndex, totals } from './engine/grades';
import type { GradeRecord, Plan } from './types';

export interface StoreCourse {
  code: string;
  title: string;
  credits?: number;
  prerequisites?: string[];
  recommended?: string[];
  programPrerequisites?: { program: string; codes: string[] }[];
}

export type BulkMode = 'replace' | 'set';
export interface BulkSemester { name: string; courses: string[] }

export interface PlanStore {
  saved: 'account' | 'browser';
  load(): Promise<Plan>;
  addSemester(name: string): Promise<Plan>;
  removeSemester(id: string): Promise<Plan>;
  addCourse(semesterId: string, code: string): Promise<Plan>;
  removeCourse(semesterId: string, courseId: string): Promise<Plan>;
  saveSemesters(mode: BulkMode, semesters: BulkSemester[]): Promise<Plan>;
  saveRecords(records: Omit<GradeRecord, '_id' | 'counted'>[]): Promise<Plan>;
}

export const accountStore: PlanStore = {
  saved: 'account',
  load: async () => (await api.get('/planner')).data,
  addSemester: async (name) => (await api.post('/planner/semesters', { name })).data,
  removeSemester: async (id) => (await api.delete(`/planner/semesters/${id}`)).data,
  addCourse: async (id, code) => (await api.post(`/planner/semesters/${id}/courses`, { course: code })).data,
  removeCourse: async (id, courseId) => (await api.delete(`/planner/semesters/${id}/courses/${courseId}`)).data,
  saveSemesters: async (mode, semesters) => (await api.put('/planner/semesters', { mode, semesters })).data,
  saveRecords: async (records) => (await api.put('/planner/records', { records })).data,
};

/* ---------------------------------------------------------------- in this browser */

const PLAN_KEY = 'cc-plan';
const RECORDS_KEY = 'cc-transcript'; // shared with the CGPA calculator
const FAILED = ['F', 'I', 'W'];
const SEMESTER = /^(Spring|Summer|Fall) \d{4}$/;

interface LocalPlan { semesters: { _id: string; name: string; courses: string[] }[] }

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: nothing more to do */
  }
};
const newId = () => Math.random().toString(36).slice(2, 12);

/** The same wording the server uses, so the Bangla translations of its messages apply too. */
const fail = (message: string) => Promise.reject({ response: { data: { message } } });

export function present(local: LocalPlan, records: GradeRecord[], courses: StoreCourse[], program: string): Plan {
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const withIds = records.map((r, i) => ({ ...r, _id: r._id || `r${i}` }));
  const t = totals(withIds.map((r) => ({ id: r._id, code: r.code, title: r.title, credits: r.credits, grade: r.grade as Grade, semester: r.semester })));
  const counted = new Set([...t.counted.values()].map((a) => a.id));
  const shaped = withIds.map((r) => ({ ...r, counted: counted.has(r._id) }));
  const before = new Set(shaped.filter((r) => r.counted && !FAILED.includes(r.grade)).map((r) => r.code));

  let planned = 0;
  const semesters = [...local.semesters]
    .sort((a, b) => semesterIndex(a.name) - semesterIndex(b.name))
    .map((s) => {
      const list = s.courses
        .map((code) => byCode.get(code))
        .filter((c): c is StoreCourse => !!c)
        .map((c) => {
          const hard = c.programPrerequisites?.find((p) => p.program === program)?.codes ?? c.prerequisites ?? [];
          return {
            _id: c.code,
            code: c.code,
            title: c.title,
            credits: c.credits ?? 3,
            prerequisites: hard,
            missing: hard.filter((p) => !before.has(p)),
            advised: (c.recommended ?? []).filter((p) => !before.has(p)),
          };
        });
      list.forEach((c) => before.add(c.code));
      const credits = list.reduce((n, c) => n + c.credits, 0);
      planned += credits;
      return { _id: s._id, name: s.name, credits, courses: list };
    });

  return {
    semesters,
    records: shaped.sort((a, b) => semesterIndex(b.semester) - semesterIndex(a.semester) || a.code.localeCompare(b.code)),
    summary: { cgpa: t.cgpa, credits: t.earned, attempted: t.attempted, planned, standing: null },
  };
}

export function browserStore(courses: StoreCourse[], program = 'CSE'): PlanStore {
  const known = new Set(courses.map((c) => c.code));
  const plan = () => read<LocalPlan>(PLAN_KEY, { semesters: [] });
  const records = () => {
    const list = read<GradeRecord[]>(RECORDS_KEY, []);
    return Array.isArray(list) ? list : [];
  };
  const passed = () => new Set(records().filter((r) => !FAILED.includes(r.grade)).map((r) => r.code));
  const show = () => Promise.resolve(present(plan(), records(), courses, program));
  const save = (p: LocalPlan) => {
    write(PLAN_KEY, p);
    return show();
  };

  return {
    saved: 'browser',
    load: show,
    addSemester(name) {
      const p = plan();
      if (!SEMESTER.test(name)) return fail('Semester looks like Fall 2026.');
      if (p.semesters.some((s) => s.name === name)) return fail(`${name} is already in your plan.`);
      if (p.semesters.length >= 16) return fail('That is enough semesters for one degree.');
      p.semesters.push({ _id: newId(), name, courses: [] });
      return save(p);
    },
    removeSemester(id) {
      const p = plan();
      p.semesters = p.semesters.filter((s) => s._id !== id);
      return save(p);
    },
    addCourse(id, code) {
      const p = plan();
      const s = p.semesters.find((x) => x._id === id);
      if (!s) return fail('That semester is not in your plan.');
      if (!known.has(code)) return fail('That course is not in the catalogue.');
      if (p.semesters.some((x) => x.courses.includes(code))) return fail(`${code} is already planned.`);
      if (passed().has(code)) return fail(`You have already passed ${code}.`);
      if (s.courses.length >= 7) return fail('Seven courses is the most one semester can hold.');
      s.courses.push(code);
      return save(p);
    },
    removeCourse(id, courseId) {
      const p = plan();
      const s = p.semesters.find((x) => x._id === id);
      if (s) s.courses = s.courses.filter((c) => c !== courseId);
      return save(p);
    },
    saveSemesters(mode, semesters) {
      const names = semesters.map((s) => s.name);
      if (names.some((n) => !SEMESTER.test(n))) return fail('Semester looks like Fall 2026.');
      if (new Set(names).size !== names.length) return fail('A semester appears twice.');
      const unknown = [...new Set(semesters.flatMap((s) => s.courses))].filter((c) => !known.has(c));
      if (unknown.length) return fail(`Not in the catalogue: ${unknown.join(', ')}.`);
      const done = passed();
      const p = mode === 'replace' ? { semesters: [] } : plan();
      const moving = new Set(semesters.flatMap((s) => s.courses));
      p.semesters.forEach((s) => {
        if (!names.includes(s.name)) s.courses = s.courses.filter((c) => !moving.has(c));
      });
      for (const s of semesters) {
        const list = [...new Set(s.courses)].filter((c) => !done.has(c)).slice(0, 7);
        const existing = p.semesters.find((x) => x.name === s.name);
        if (existing) existing.courses = list;
        else p.semesters.push({ _id: newId(), name: s.name, courses: list });
      }
      if (p.semesters.length > 16) return fail('That is enough semesters for one degree.');
      return save(p);
    },
    saveRecords(list) {
      write(RECORDS_KEY, list.map((r) => ({ ...r, _id: newId() })));
      const p = plan();
      const done = passed();
      p.semesters.forEach((s) => {
        s.courses = s.courses.filter((c) => !done.has(c));
      });
      return save(p);
    },
  };
}
