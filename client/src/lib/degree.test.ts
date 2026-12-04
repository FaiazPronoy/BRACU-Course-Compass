import { describe, expect, it } from 'vitest';
import { courses } from '../../../server/src/catalogue';
import {
  buildRules, degreeFor, DEGREES, load, maxCourses, needs, nextOptions, nextTerm, place, progress, RESIDENTIAL, roadmap, suggest,
} from './degree';

const cse = DEGREES.CSE;
const rules = buildRules(courses, 'CSE');
const known = new Set(courses.map((c) => c.code));

// a real CSE student's twelve semesters
const PLAN = [
  ['CSE110', 'MAT110', 'ENG101'],
  ['CSE230', 'CSE111', 'PHY111', 'STA201'],
  ['HUM103', 'EMB101', 'BNG103', 'ENG102'],
  ['CSE220', 'CSE320', 'PHY112', 'SOC101'],
  ['CSE221', 'CSE250', 'MAT120', 'HUM101'],
  ['CSE422', 'CSE251', 'CSE370', 'CSE331'],
  ['MAT216', 'CSE321', 'CSE471', 'ECO101'],
  ['CSE423', 'CSE260', 'CSE470', 'CSE426'],
  ['CSE341', 'CSE350', 'CSE330', 'CST301'],
  ['CSE461', 'CSE447', 'CSE340', 'CHN101'],
  ['MAT215', 'CSE460', 'CSE420'],
  ['CSE360', 'CSE421', 'CSE400'],
];

describe('degree requirements', () => {
  it('adds up to 136 credits for CSE and 124 for CS', () => {
    for (const d of Object.values(DEGREES)) {
      expect(Object.values(d.credits).reduce((a, b) => a + b, 0)).toBe(d.total);
      const courses = d.core.length + d.school.length + d.electives + d.streams.reduce((n, s) => n + s.required.length + s.pick, 0) + d.freeGened;
      expect(courses * 3 + 4).toBe(d.total);
    }
  });

  it('counts the whole plan as a finished degree', () => {
    const p = progress(cse, PLAN.flat(), []);
    for (const g of p.groups) expect(g.done, g.group).toBe(g.need);
    expect(p.earned).toBe(136);
    expect(p.other).toEqual([]);
    expect(p.residentialDone).toBe(true);
  });

  it('puts SOC101, ECO101, CST301 and CHN101 in GenEd and the CSE extras in electives', () => {
    const where = Object.fromEntries(place(cse, PLAN.flat()).map((p) => [p.code, p]));
    expect(where.SOC101).toMatchObject({ group: 'gened', stream: 4 });
    expect(where.ECO101).toMatchObject({ group: 'gened', free: true });
    expect(where.CHN101).toMatchObject({ group: 'gened', free: true });
    expect(where.CSE426.group).toBe('elective');
    expect(where.CSE447.group).toBe('elective');
  });

  it('leaves open GenEd slots instead of naming a course', () => {
    const left = needs(cse, PLAN.slice(0, 3).flat(), rules);
    const slots = left.filter((i) => i.slot);
    expect(slots.map((s) => s.key)).toEqual(['s3-1', 's4-1', 'free-1', 'free-2', 'free-3', 'elec-1', 'elec-2']);
    expect(left.some((i) => i.code === 'SOC101')).toBe(false);
  });

  it('suggests different GenEd courses to different students', () => {
    const slot = { kind: 'stream' as const, stream: 4 };
    const a = suggest(cse, slot, [], known, 'student-a');
    const b = suggest(cse, slot, [], known, 'student-b');
    expect(new Set(a)).toEqual(new Set(b));
    expect(a.every((c) => known.has(c))).toBe(true);
    expect(a.join()).not.toBe(b.join());
  });
});

describe('semester load', () => {
  it('rises with hard, lab and maths courses', () => {
    const easy = load(['ENG101', 'BNG103', 'HUM103', 'EMB101'].map((code) => ({ code, credits: 3 })));
    const hard = load(['CSE221', 'CSE250', 'MAT120', 'CSE230'].map((code) => ({ code, credits: 3 })));
    expect(['light', 'manageable']).toContain(easy.band);
    expect(easy.score).toBeLessThan(4.5);
    expect(hard.score).toBeGreaterThan(7.5);
    expect(hard.labs).toBe(3);
  });

  it('allows five courses only from the sixth semester at 3.5', () => {
    expect(maxCourses(5, 3.9)).toBe(4);
    expect(maxCourses(6, 3.4)).toBe(4);
    expect(maxCourses(6, 3.5)).toBe(5);
  });
});

describe('roadmap', () => {
  const ctx = { deg: cse, rules, done: [], planned: [], cgpa: null, finished: 0, after: 'Summer 2026' };

  it('finishes the degree from scratch, in order, with the residential semester third', () => {
    const road = roadmap(ctx);
    const seen = new Set<string>();
    for (const sem of road) {
      expect(sem.items.length).toBeLessThanOrEqual(4);
      for (const i of sem.items) for (const p of i.hard) expect(seen.has(p), `${i.code} needs ${p} by ${sem.name}`).toBe(true);
      sem.items.forEach((i) => i.code && seen.add(i.code));
    }
    expect(road[0].name).toBe('Fall 2026');
    expect(road[2].residential).toBe(true);
    expect(road[2].items.map((i) => i.code).sort()).toEqual([...RESIDENTIAL].sort());
    expect(road.reduce((n, s) => n + s.items.reduce((x, i) => x + i.credits, 0), 0)).toBe(136);
    expect(road.length).toBeLessThanOrEqual(12);
    expect(road.at(-1)!.items.some((i) => i.code === 'CSE400')).toBe(true);
  });

  it('starts after the semesters already done and planned', () => {
    const road = roadmap({ ...ctx, done: PLAN.slice(0, 6).flat(), finished: 6, after: 'Spring 2026', planned: [{ name: 'Summer 2026', codes: PLAN[6] }] });
    expect(road[0]).toMatchObject({ name: 'Summer 2026', fixed: true, n: 7 });
    expect(road[1].name).toBe('Fall 2026');
    expect(road.flatMap((s) => s.items).some((i) => i.code === 'CSE221')).toBe(false);
  });

  it('offers a residential semester as the only choice when it is due', () => {
    const opts = nextOptions({ ...ctx, done: PLAN.slice(0, 2).flat(), finished: 2 });
    expect(opts).toHaveLength(1);
    expect(opts[0].kind).toBe('residential');
  });

  it('offers four different ways through the next semester', () => {
    const opts = nextOptions({ ...ctx, done: PLAN.slice(0, 5).flat(), finished: 5, cgpa: 3.6 });
    expect(opts.map((o) => o.kind).slice(0, 3)).toEqual(['steady', 'cg', 'fast']);
    // two strategies that land on the same courses are shown once
    const sets = opts.map((o) => o.items.map((i) => i.key).sort().join());
    expect(new Set(sets).size).toBe(sets.length);
    const cg = opts.find((o) => o.kind === 'cg')!;
    for (const o of opts) expect(cg.load.score).toBeLessThanOrEqual(o.load.score);
  });

  it('names the next term', () => {
    expect(nextTerm('Fall 2026')).toBe('Spring 2027');
    expect(nextTerm('Spring 2026')).toBe('Summer 2026');
  });
});

describe('entry paths', () => {
  const base = { rules, done: [] as string[], planned: [], cgpa: null, finished: 0, after: 'Summer 2026' };
  const codes = (road: ReturnType<typeof roadmap>) => road.map((s) => s.items.map((i) => i.code ?? i.key));

  it('puts ENG091 and MAT092 first and still finishes 136 credits', () => {
    const entry = { eng: '091', mat: '092' } as const;
    const road = roadmap({ ...base, deg: degreeFor(cse, entry), entry });
    const sems = codes(road);
    expect(sems[0]).toEqual(expect.arrayContaining(['ENG091', 'MAT092']));
    const at = (c: string) => sems.findIndex((s) => s.includes(c));
    expect(at('ENG101')).toBeGreaterThan(at('ENG091'));
    expect(at('MAT110')).toBeGreaterThan(at('MAT092'));
    expect(road.reduce((n, s) => n + s.load.credits, 0)).toBe(136);
  });

  it('gives ENG102 starters ENG103 in the residential semester', () => {
    const entry = { eng: '102', mat: '110' } as const;
    const road = roadmap({ ...base, deg: degreeFor(cse, entry), entry });
    const sems = codes(road);
    expect(sems[0]).toContain('ENG102');
    expect(sems.flat()).not.toContain('ENG101');
    expect(road[2].residential).toBe(true);
    expect(sems[2].sort()).toEqual(['BNG103', 'EMB101', 'ENG103', 'HUM103']);
    expect(road.reduce((n, s) => n + s.load.credits, 0)).toBe(136);
  });

  it('fills the residential seat with BU201 when ENG102 is already done', () => {
    const done = ['CSE110', 'MAT110', 'ENG101', 'ENG102', 'CSE111', 'CSE230', 'PHY111', 'STA201'];
    const opts = nextOptions({ ...base, deg: cse, done, finished: 2 });
    expect(opts[0].kind).toBe('residential');
    expect(opts[0].items.map((i) => i.code).sort()).toEqual(['BNG103', 'BU201', 'EMB101', 'HUM103']);
    expect(progress(cse, [...done, 'BNG103', 'BU201', 'EMB101', 'HUM103'], []).residentialDone).toBe(true);
  });
});
