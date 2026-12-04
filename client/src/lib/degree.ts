/**
 * The CSE and CS degrees at BRAC University, and the planning built on them:
 * where each course counts, how heavy a semester is, the next-semester options
 * and a roadmap to graduation.
 *
 * Sources: the department's 2023 degree plans and course-sequence flowcharts for
 * CSE and CS, its prerequisite sheet, and a friend's planner for the difficulty
 * scores. Pure functions only, so it is easy to test.
 */
import { scoresOf } from './courseScores';
import { TERMS } from './engine/grades';

export type ProgramCode = 'CSE' | 'CS';
export const DEGREE_PROGRAMS: ProgramCode[] = ['CSE', 'CS'];
export type Group = 'gened' | 'school' | 'core' | 'elective' | 'project';
export const GROUPS: Group[] = ['core', 'school', 'gened', 'elective', 'project'];

// courses a real student's plan marks as having a lab, on top of the survey's lab-heavy ones
const LABS = new Set(['CSE220', 'CSE221', 'CSE250', 'CSE251', 'CSE260', 'CSE321', 'CSE330', 'CSE341', 'CSE350', 'CSE360',
  'CSE370', 'CSE420', 'CSE421', 'CSE422', 'CSE423', 'CSE460', 'CSE461', 'CSE471', 'MAT120', 'PHY112']);

export interface Facts { d: number; math: number; lab: boolean }
const GENED_SLOT: Facts = { d: 4.1, math: 1, lab: false };
const ELECTIVE_SLOT: Facts = { d: 7, math: 6, lab: false };

export function facts(code: string): Facts {
  const m = scoresOf(code);
  if (m) return { d: m.difficulty, math: m.math, lab: LABS.has(code) || m.lab >= 7 };
  return code.startsWith('CSE') ? ELECTIVE_SLOT : { d: 4.3, math: 2, lab: false };
}

/** ENG091 and MAT092 are remedial: they must be passed but carry no credit. */
export const REMEDIAL = ['ENG091', 'MAT092'];
export const creditsOf = (code: string) => (code === 'CSE400' ? 4 : REMEDIAL.includes(code) ? 0 : 3);

// the same course under another code
const EQUIV: Record<string, string> = { DEV101: 'EMB101', CSE161: 'CSE110', ANT202: 'SOC201' };
export const norm = (code: string) => EQUIV[code] ?? code;

/**
 * Where a student starts depends on the admission test: English at ENG091, ENG101 or ENG102,
 * maths at MAT092 or MAT110. The department has a flowchart for each combination.
 */
export interface Entry { eng: '091' | '101' | '102'; mat: '092' | '110' }
export const DEFAULT_ENTRY: Entry = { eng: '101', mat: '110' };

/** Taken together in the residential semester at Savar. ENG102 starters take ENG103 there instead. */
export const residentialFor = (entry: Entry = DEFAULT_ENTRY) =>
  ['BNG103', 'EMB101', entry.eng === '102' ? 'ENG103' : 'ENG102', 'HUM103'];
export const RESIDENTIAL = residentialFor();

/** The degree as it stands for one entry point. */
export function degreeFor(base: Degree, entry: Entry = DEFAULT_ENTRY): Degree {
  const at = { ...base.at };
  const remedial: string[] = [];
  const extraHard: Record<string, string[]> = {};
  let streams = base.streams;
  if (entry.eng === '091') {
    remedial.push('ENG091');
    extraHard.ENG101 = ['ENG091'];
    Object.assign(at, { ENG091: 1, ENG101: 2 });
  }
  if (entry.eng === '102') {
    streams = streams.map((s) => (s.id === 1 ? { ...s, required: ['ENG102', 'ENG103'] } : s));
    Object.assign(at, { ENG102: 1, ENG103: 3 });
    delete at.ENG101;
  }
  if (entry.mat === '092') {
    remedial.push('MAT092');
    extraHard.MAT110 = ['MAT092'];
    Object.assign(at, { MAT092: 1, MAT110: 2, PHY111: 2 });
  }
  return { ...base, at, streams, remedial, extraHard };
}

export interface Stream { id: number; required: string[]; pick: number; from: string[]; max?: number }

export interface Degree {
  code: ProgramCode;
  total: number;
  credits: Record<Group, number>;
  streams: Stream[];
  freeGened: number;
  school: string[];
  core: string[];
  electives: number;
  /** a CSE degree counts only CSE courses as electives; CS takes anything once one is CSE */
  cseElectivesOnly: boolean;
  project: string[];
  /** the semester each course sits in on the department's flowchart */
  at: Record<string, number>;
  genedAt: number[];
  electiveAt: number[];
  /** ENG091 and MAT092 for students who start there */
  remedial?: string[];
  extraHard?: Record<string, string[]>;
}

const SOCIAL = ['PSY101', 'SOC101', 'ANT101', 'POL101', 'BUS201', 'ECO101', 'ECO102', 'ECO105', 'BUS102', 'POL102',
  'POL201', 'SOC201', 'ANT342', 'ANT351', 'BUS333'];
const CST = ['CST301', 'CST302', 'CST303', 'CST304', 'CST305', 'CST306', 'CST307', 'CST308', 'CST309', 'CST310'];
const FLOW_START: Record<string, number> = {
  CSE110: 1, MAT110: 1, ENG101: 1, PHY111: 1,
  CSE111: 2, CSE230: 2, STA201: 2, PHY112: 2,
  BNG103: 3, EMB101: 3, ENG102: 3, HUM103: 3,
};

export const DEGREES: Record<ProgramCode, Degree> = {
  CSE: {
    code: 'CSE',
    total: 136,
    credits: { gened: 39, school: 12, core: 75, elective: 6, project: 4 },
    streams: [
      { id: 1, required: ['ENG101', 'ENG102'], pick: 0, from: [] },
      { id: 2, required: ['MAT110', 'PHY111', 'STA201'], pick: 0, from: ['CHE101', 'BIO101', 'ENV103'] },
      { id: 3, required: ['HUM103', 'BNG103'], pick: 1, from: ['HUM101', 'HUM102', 'HST102', 'HST104', 'ENG113', 'ENG114', 'ENG115', 'ENG333'] },
      { id: 4, required: ['EMB101'], pick: 1, from: SOCIAL },
      { id: 5, required: [], pick: 0, from: CST, max: 1 },
    ],
    freeGened: 3,
    school: ['MAT120', 'MAT215', 'MAT216', 'PHY112'],
    core: ['CSE110', 'CSE111', 'CSE220', 'CSE221', 'CSE230', 'CSE250', 'CSE251', 'CSE260', 'CSE320', 'CSE321', 'CSE330',
      'CSE331', 'CSE340', 'CSE341', 'CSE350', 'CSE360', 'CSE370', 'CSE420', 'CSE421', 'CSE422', 'CSE423', 'CSE460',
      'CSE461', 'CSE470', 'CSE471'],
    electives: 2,
    cseElectivesOnly: true,
    project: ['CSE400'],
    at: {
      ...FLOW_START,
      CSE220: 4, MAT120: 4, CSE250: 4,
      CSE221: 5, MAT216: 5, CSE251: 5,
      CSE321: 6, CSE330: 6, CSE260: 6,
      CSE370: 7, MAT215: 7, CSE340: 7, CSE350: 7,
      CSE422: 8, CSE320: 8, CSE341: 8,
      CSE331: 9, CSE360: 9, CSE460: 9,
      CSE420: 10, CSE421: 10, CSE423: 10,
      CSE470: 11, CSE471: 11, CSE461: 11, CSE400: 11,
    },
    genedAt: [4, 5, 6, 8, 9],
    electiveAt: [12, 12],
  },
  CS: {
    code: 'CS',
    total: 124,
    credits: { gened: 39, school: 12, core: 48, elective: 21, project: 4 },
    streams: [
      { id: 1, required: ['ENG101', 'ENG102'], pick: 0, from: [] },
      { id: 2, required: ['MAT110', 'PHY111', 'STA201'], pick: 0, from: ['CHE101', 'BIO101', 'ENV103', 'GSC110'] },
      { id: 3, required: ['HUM103', 'BNG103'], pick: 1, from: ['HUM101', 'HUM102', 'HST102', 'HST103', 'HST104', 'HUM207',
        'ENG110', 'ENG113', 'ENG114', 'ENG115', 'ENG333', 'HUM104', 'HUM110', 'HUM201', 'HUM210', 'HUM301'] },
      { id: 4, required: ['EMB101'], pick: 1, from: [...SOCIAL, 'POL103', 'POL202', 'POL203', 'POL210', 'PSY102', 'DEV104', 'DEV201', 'BUS335'] },
      { id: 5, required: [], pick: 1, from: ['CST201', 'CST204', ...CST, 'CST314', 'CST333', 'BUS334'] },
    ],
    freeGened: 2,
    school: ['MAT120', 'MAT215', 'MAT216', 'PHY112'],
    core: ['CSE110', 'CSE111', 'CSE220', 'CSE221', 'CSE230', 'CSE260', 'CSE321', 'CSE330', 'CSE331', 'CSE340', 'CSE370',
      'CSE420', 'CSE421', 'CSE422', 'CSE423', 'CSE470'],
    electives: 7,
    cseElectivesOnly: false,
    project: ['CSE400'],
    at: {
      ...FLOW_START,
      CSE220: 4, MAT120: 4, CSE260: 4,
      CSE221: 5, MAT216: 5, CSE340: 5,
      CSE321: 6, CSE330: 6, CSE331: 6,
      CSE370: 7, MAT215: 7, CSE420: 7,
      CSE422: 8, CSE423: 8,
      CSE470: 9, CSE421: 9,
      CSE400: 10,
    },
    genedAt: [4, 5, 6, 7, 10],
    electiveAt: [8, 8, 9, 9, 10, 10, 11],
  },
};

/** The CSE and CS sequences differ: CS students skip CSE250/251, so CSE260 has nothing before it. */
const PROGRAM_HARD: Partial<Record<ProgramCode, Record<string, string[]>>> = { CS: { CSE260: [] } };

export interface Rule { hard: string[]; soft: string[] }
export type Rules = Record<string, Rule>;

interface CatalogueCourse {
  code: string;
  prerequisites?: string[];
  recommended?: string[];
  programPrerequisites?: { program: string; codes: string[] }[];
}

export function buildRules(courses: CatalogueCourse[], program: ProgramCode): Rules {
  const out: Rules = {};
  for (const c of courses) {
    const own = c.programPrerequisites?.find((p) => p.program === program)?.codes;
    out[c.code] = {
      hard: PROGRAM_HARD[program]?.[c.code] ?? own ?? c.prerequisites ?? [],
      soft: c.recommended ?? [],
    };
  }
  return out;
}

/* ---------------------------------------------------------------- where a course counts */

export interface Placement { code: string; group: Group | 'other'; stream?: number; free?: boolean }

export function place(deg: Degree, codes: string[]): Placement[] {
  const seen = new Set<string>();
  const list = codes.map(norm).filter((c) => !seen.has(c) && seen.add(c));
  const out = new Map<string, Placement>();
  const picked: Record<number, number> = {};
  let free = 0;
  let electives = 0;

  for (const code of list) {
    if (deg.core.includes(code)) out.set(code, { code, group: 'core' });
    else if (deg.school.includes(code)) out.set(code, { code, group: 'school' });
    else if (deg.project.includes(code)) out.set(code, { code, group: 'project' });
    else {
      const s = deg.streams.find((x) => x.required.includes(code));
      if (s) out.set(code, { code, group: 'gened', stream: s.id });
    }
  }
  const cstCap = deg.streams.find((s) => s.id === 5)?.max ?? Infinity;
  let cst = 0;
  for (const code of list) {
    if (out.has(code)) continue;
    const s = deg.streams.find((x) => x.from.includes(code));
    const isCst = s?.id === 5;
    if (s && (picked[s.id] ?? 0) < s.pick) {
      picked[s.id] = (picked[s.id] ?? 0) + 1;
      if (isCst) cst++;
      out.set(code, { code, group: 'gened', stream: s.id });
      continue;
    }
    const genedLike = s ? s.id >= 2 && !(isCst && cst >= cstCap) : !code.startsWith('CSE');
    if (genedLike && free < deg.freeGened) {
      free++;
      if (isCst) cst++;
      out.set(code, { code, group: 'gened', stream: s?.id, free: true });
      continue;
    }
    if (electives < deg.electives && (code.startsWith('CSE') || !deg.cseElectivesOnly)) {
      electives++;
      out.set(code, { code, group: 'elective' });
      continue;
    }
    out.set(code, { code, group: 'other' });
  }
  return list.map((c) => out.get(c)!);
}

export interface GroupProgress { group: Group; need: number; done: number; planned: number }
export interface StreamProgress { id: number; need: number; done: number; planned: number; missing: string[] }

export function progress(deg: Degree, done: string[], planned: string[], entry: Entry = DEFAULT_ENTRY) {
  const doneSet = new Set(done.map(norm));
  const placed = place(deg, [...done, ...planned]);
  const groups: GroupProgress[] = GROUPS.map((group) => ({ group, need: deg.credits[group], done: 0, planned: 0 }));
  for (const p of placed) {
    if (p.group === 'other') continue;
    const g = groups.find((x) => x.group === p.group)!;
    g[doneSet.has(p.code) ? 'done' : 'planned'] += creditsOf(p.code);
  }
  const streams: StreamProgress[] = deg.streams.map((s) => {
    const mine = placed.filter((p) => p.group === 'gened' && p.stream === s.id && !p.free);
    return {
      id: s.id,
      need: s.required.length + s.pick,
      done: mine.filter((p) => doneSet.has(p.code)).length,
      planned: mine.filter((p) => !doneSet.has(p.code)).length,
      missing: s.required.filter((c) => !mine.some((p) => p.code === c)),
    };
  });
  const free = placed.filter((p) => p.free);
  const earned = placed.filter((p) => p.group !== 'other' && doneSet.has(p.code)).reduce((n, p) => n + creditsOf(p.code), 0);
  const plannedCredits = placed.filter((p) => p.group !== 'other' && !doneSet.has(p.code)).reduce((n, p) => n + creditsOf(p.code), 0);
  return {
    groups,
    streams,
    freeGened: { need: deg.freeGened, done: free.filter((p) => doneSet.has(p.code)).length, planned: free.filter((p) => !doneSet.has(p.code)).length },
    earned,
    planned: plannedCredits,
    other: placed.filter((p) => p.group === 'other' && creditsOf(p.code) > 0).map((p) => p.code),
    remedial: (deg.remedial ?? []).map((code) => ({ code, done: doneSet.has(code) })),
    residentialDone: residentialFor(entry).every((c) => doneSet.has(c) || (c.startsWith('ENG') && doneSet.has('BU201'))),
  };
}

/* ---------------------------------------------------------------- what is left */

export type SlotKind = 'stream' | 'free' | 'elective';
export interface Item {
  key: string;
  code?: string;
  slot?: { kind: SlotKind; stream?: number };
  credits: number;
  at: number;
  hard: string[];
  soft: string[];
}

export function needs(deg: Degree, have: string[], rules: Rules, choices: Record<string, string> = {}): Item[] {
  const haveSet = new Set(have.map(norm));
  const placed = place(deg, have);
  const all = new Set([...(deg.remedial ?? []), ...deg.core, ...deg.school, ...deg.project, ...deg.streams.flatMap((s) => s.required)]);
  const item = (code: string, key = code, at = deg.at[code] ?? 8): Item => {
    const base = rules[code] ?? { hard: [], soft: [] };
    const r = { ...base, hard: [...base.hard, ...(deg.extraHard?.[code] ?? [])] };
    // a prerequisite outside this degree (and not done) cannot block the plan
    return { key, code, credits: creditsOf(code), at, hard: r.hard.map(norm).filter((p) => all.has(p) || haveSet.has(p)), soft: r.soft.map(norm) };
  };
  const out: Item[] = [...all].filter((c) => !haveSet.has(c)).map((c) => item(c));

  const genedAt = [...deg.genedAt];
  const slot = (key: string, kind: SlotKind, at: number, stream?: number): Item => {
    const chosen = choices[key];
    if (chosen && !haveSet.has(chosen)) return { ...item(chosen, key, at), slot: { kind, stream } };
    return { key, slot: { kind, stream }, credits: 3, at, hard: [], soft: [] };
  };
  // count only what is already used, so the number of open slots is right
  for (const s of deg.streams) {
    const used = placed.filter((p) => p.group === 'gened' && p.stream === s.id && !p.free && s.from.includes(p.code)).length;
    for (let i = used; i < s.pick; i++) out.push(slot(`s${s.id}-${i + 1}`, 'stream', genedAt.shift() ?? 9, s.id));
  }
  const free = placed.filter((p) => p.free).length;
  for (let i = free; i < deg.freeGened; i++) out.push(slot(`free-${i + 1}`, 'free', genedAt.shift() ?? 9));
  const electives = placed.filter((p) => p.group === 'elective').length;
  for (let i = electives; i < deg.electives; i++) out.push(slot(`elec-${i + 1}`, 'elective', deg.electiveAt[i] ?? 12));
  return out;
}

/** The codes a slot can be filled with, in an order that differs from student to student. */
export function suggest(deg: Degree, slot: NonNullable<Item['slot']>, have: string[], known: Set<string>, seed: string, taken: string[] = []) {
  const skip = new Set([...have.map(norm), ...taken]);
  const placed = place(deg, have);
  let pool: string[];
  if (slot.kind === 'stream') pool = deg.streams.find((s) => s.id === slot.stream)?.from ?? [];
  else if (slot.kind === 'free') {
    const cst = deg.streams.find((s) => s.id === 5)!;
    const cstUsed = placed.filter((p) => p.code.startsWith('CST')).length;
    pool = deg.streams.filter((s) => s.id >= 2 && (s.id !== 5 || cstUsed < (cst.max ?? Infinity))).flatMap((s) => s.from);
  } else {
    const fixed = new Set([...deg.core, ...deg.school, ...deg.project]);
    pool = [...known].filter((c) => c.startsWith('CSE') && !fixed.has(c));
  }
  return shuffle([...new Set(pool)].filter((c) => known.has(c) && !skip.has(c)), `${seed}:${slot.kind}:${slot.stream ?? ''}`);
}

function shuffle<T>(list: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ---------------------------------------------------------------- how heavy a semester is */

export type Band = 'light' | 'manageable' | 'moderate' | 'heavy' | 'veryHeavy' | 'extreme';
export interface Load { score: number; band: Band; labs: number; credits: number }

const factsOf = (i: Pick<Item, 'code' | 'slot'>) =>
  i.code ? facts(i.code) : i.slot?.kind === 'elective' ? ELECTIVE_SLOT : GENED_SLOT;

export function load(list: Pick<Item, 'code' | 'slot' | 'credits'>[]): Load {
  const credits = list.reduce((n, i) => n + i.credits, 0);
  if (!list.length) return { score: 0, band: 'light', labs: 0, credits };
  const f = list.map(factsOf);
  const raw = f.reduce((n, x) => n + x.d, 0) / f.length
    + 0.33 * f.filter((x) => x.d >= 7.5).length
    + 0.14 * f.filter((x) => x.lab).length
    + 0.2 * f.filter((x) => x.math >= 7.5).length
    + (credits > 12 ? 0.2 * (credits - 12) : 0);
  const score = Math.round(Math.min(10, raw) * 10) / 10;
  const band: Band = score <= 3 ? 'light' : score <= 4.5 ? 'manageable' : score <= 6 ? 'moderate'
    : score <= 7.5 ? 'heavy' : score <= 9 ? 'veryHeavy' : 'extreme';
  return { score, band, labs: f.filter((x) => x.lab).length, credits };
}

/** Five courses only from the 6th semester, and only with a CGPA of 3.5 or more. */
export const maxCourses = (n: number, cgpa: number | null) => (n >= 6 && (cgpa ?? 0) >= 3.5 ? 5 : 4);

export function nextTerm(name: string) {
  const [term, year] = name.split(' ');
  const i = TERMS.indexOf(term as (typeof TERMS)[number]);
  return i === TERMS.length - 1 ? `${TERMS[0]} ${Number(year) + 1}` : `${TERMS[i + 1]} ${year}`;
}

export const termKey = (name: string) => {
  const [term, year] = name.split(' ');
  return Number(year) * TERMS.length + TERMS.indexOf(term as (typeof TERMS)[number]);
};

export function previousTerm(name: string) {
  const [term, year] = name.split(' ');
  const i = TERMS.indexOf(term as (typeof TERMS)[number]);
  return i === 0 ? `${TERMS[TERMS.length - 1]} ${Number(year) - 1}` : `${TERMS[i - 1]} ${year}`;
}

/* ---------------------------------------------------------------- planning */

export interface Ctx {
  deg: Degree;
  rules: Rules;
  done: string[];
  /** semesters already in the plan, in order */
  planned: { name: string; codes: string[] }[];
  cgpa: number | null;
  /** semesters already finished */
  finished: number;
  /** the term the roadmap starts after */
  after: string;
  choices?: Record<string, string>;
  pace?: 'steady' | 'push';
  /** the earliest term a new semester can be named (no planning into the past) */
  notBefore?: string;
  entry?: Entry;
}

const unlocks = (items: Item[]) => {
  const count: Record<string, number> = {};
  const deps = (code: string, seen = new Set<string>()): number => {
    for (const i of items) if (i.code && !seen.has(i.code) && i.hard.includes(code)) { seen.add(i.code); deps(i.code, seen); }
    return seen.size;
  };
  for (const i of items) if (i.code) count[i.code] = deps(i.code);
  return count;
};

const ready = (i: Item, done: Set<string>, credits: number, deg: Degree) =>
  i.hard.every((p) => done.has(p)) && (i.code !== 'CSE400' || credits >= deg.total - 36);

const priority = (i: Item, done: Set<string>, opens: Record<string, number>) =>
  i.at + (i.soft.some((s) => !done.has(s)) ? 1 : 0) - (i.code ? opens[i.code] ?? 0 : 0) * 0.05;

/**
 * The residential semester holds four courses. When its English course is already done,
 * BU201 (Community Engagement and Action) takes that seat and counts as a GenEd elective.
 */
function withBu201(rs: Item[], left: Item[], done: Set<string>, rules: Rules): Item[] {
  if (rs.length >= 4 || done.has('BU201') || rs.some((i) => i.code === 'BU201')) return rs;
  const seat = left.find((i) => i.slot?.kind === 'free');
  if (!seat) return rs;
  return [...rs, { key: seat.key, code: 'BU201', credits: 3, at: seat.at, hard: rules.BU201?.hard ?? [], soft: [] }];
}

export interface RoadSem { name: string; n: number; items: Item[]; load: Load; fixed?: boolean; residential?: boolean }

export function roadmap(ctx: Ctx): RoadSem[] {
  const { deg, rules } = ctx;
  const done = new Set(ctx.done.map(norm));
  let credits = ctx.done.reduce((n, c) => n + creditsOf(c), 0);
  const out: RoadSem[] = [];
  let n = ctx.finished;
  let name = ctx.after;
  for (const s of ctx.planned) {
    n++;
    name = s.name;
    const items = s.codes.map((c) => ({ key: c, code: c, credits: creditsOf(c), at: n, hard: [], soft: [] }) as Item);
    out.push({ name, n, items, load: load(items), fixed: true });
    s.codes.forEach((c) => done.add(norm(c)));
    credits += items.reduce((x, i) => x + i.credits, 0);
  }
  let left = needs(deg, [...done], rules, ctx.choices);
  const opens = unlocks(left);
  const cap = ctx.pace === 'push' ? 9 : 7.6;
  const rs = residentialFor(ctx.entry);

  for (let guard = 0; left.length && guard < 20; guard++) {
    n++;
    name = nextTerm(name);
    if (ctx.notBefore && termKey(name) < termKey(ctx.notBefore)) name = ctx.notBefore;
    const rsLeft = left.filter((i) => i.code && rs.includes(i.code));
    let picked: Item[] = [];
    let residential = false;
    if (rsLeft.length && n >= 3 && n <= 5) {
      picked = withBu201(rsLeft.filter((i) => ready(i, done, credits, deg)), left, done, rules);
      residential = picked.length > 0;
    }
    if (!residential) {
      const holdForRs = rsLeft.length > 0 && n < 3;
      const seats = maxCourses(n, ctx.cgpa) === 5 && ctx.pace === 'push' ? 5 : 4;
      // near the end, spread what is left evenly instead of a full term and a nearly empty one
      const most = Math.ceil(left.length / Math.ceil(left.length / seats));
      // CSE400 is registered in the final term, so it waits until everything else fits beside it
      const lastTerm = left.length <= most;
      const pool = left
        .filter((i) => ready(i, done, credits, deg) && !(holdForRs && i.code && rs.includes(i.code))
          && (i.code !== 'CSE400' || lastTerm))
        .sort((a, b) => priority(a, done, opens) - priority(b, done, opens));
      // take courses in flowchart order, passing over one that makes the term too heavy
      // while a lighter one is waiting; never leave a seat empty when something is ready
      while (picked.length < most) {
        const rest = pool.filter((i) => !picked.includes(i));
        if (!rest.length) break;
        const ok = (i: Item) => {
          const l = load([...picked, i]);
          return picked.length < 2 || (l.score <= cap && l.labs <= 3);
        };
        // open GenEd and elective seats are always ready, so they wait to lighten a later term;
        // CSE400 goes last of all
        const late = (i: Item) => !!i.slot || i.code === 'CSE400';
        const fits = rest.find((i) => !late(i) && ok(i)) ?? rest.find((i) => !!i.slot && ok(i)) ?? rest.find(ok);
        picked = [...picked, fits ?? rest.sort((a, b) => load([...picked, a]).score - load([...picked, b]).score)[0]];
      }
      if (!picked.length) picked = left.slice(0, 1); // nothing is ready: do not loop for ever
    }
    out.push({ name, n, items: picked, load: load(picked), residential });
    picked.forEach((i) => i.code && done.add(i.code));
    credits += picked.reduce((x, i) => x + i.credits, 0);
    left = left.filter((i) => !picked.some((p) => p.key === i.key));
  }
  return out;
}

export type OptionKind = 'steady' | 'cg' | 'fast' | 'push' | 'residential';
export interface Option { kind: OptionKind; items: Item[]; load: Load }

function combos<T>(list: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (list.length < k) return [];
  const [head, ...rest] = list;
  return [...combos(rest, k - 1).map((c) => [head, ...c]), ...combos(rest, k)];
}

/** Everything you could take next semester, ranked by how soon the flowchart wants it. */
export function candidates(ctx: Ctx, keep: string[] = []) {
  const done = new Set(ctx.done.map(norm));
  const credits = ctx.done.reduce((n, c) => n + creditsOf(c), 0);
  const elsewhere = ctx.planned.flatMap((s) => s.codes).filter((c) => !keep.includes(c));
  const left = needs(ctx.deg, [...done, ...elsewhere], ctx.rules, ctx.choices);
  const opens = unlocks(left);
  return left
    .filter((i) => ready(i, done, credits, ctx.deg))
    .sort((a, b) => priority(a, done, opens) - priority(b, done, opens))
    .map((i) => ({ ...i, value: (i.code ? opens[i.code] ?? 0 : 0) + Math.max(0, 13 - i.at) * 0.6 }));
}

export function nextOptions(ctx: Ctx, keep: string[] = []): Option[] {
  const n = ctx.finished + 1;
  const pool = candidates(ctx, keep);
  const rsCodes = residentialFor(ctx.entry);
  const rsDue = pool.filter((i) => i.code && rsCodes.includes(i.code));
  if (rsDue.length >= 2 && n >= 3 && n <= 5) {
    const rs = withBu201(rsDue, pool, new Set(ctx.done.map(norm)), ctx.rules);
    return [{ kind: 'residential', items: rs, load: load(rs) }];
  }

  const top = pool.filter((i) => !(i.code && rsCodes.includes(i.code) && n < 3)).slice(0, 10);
  const most = Math.min(maxCourses(n, ctx.cgpa), top.length);
  const four = Math.min(4, top.length);
  const value = (c: typeof top) => c.reduce((x, i) => x + i.value, 0);
  const best = (k: number, fit: (l: Load) => boolean, better: (a: typeof top, b: typeof top) => number) => {
    const all = combos(top, k).filter((c) => c.filter((i) => i.slot).length <= 2);
    const fits = all.filter((c) => fit(load(c)));
    return (fits.length ? fits : all).sort(better)[0] ?? [];
  };
  const byValue = (a: typeof top, b: typeof top) => value(b) - value(a) || load(a).score - load(b).score;
  const picks: [OptionKind, typeof top][] = [
    ['steady', best(four, (l) => l.score <= 6.5 && l.labs <= 2, byValue)],
    ['cg', best(four, () => true, (a, b) => load(a).score - load(b).score || value(b) - value(a))],
    ['fast', best(most, (l) => l.score <= 8.5, byValue)],
    ['push', best(most, (l) => l.score <= 9.5, byValue)],
  ];
  // two strategies can land on the same courses; show each set once
  const seen = new Set<string>();
  return picks
    .filter(([, c]) => c.length)
    .filter(([, c]) => {
      const id = c.map((i) => i.key).sort().join();
      return !seen.has(id) && !!seen.add(id);
    })
    .map(([kind, items]) => ({ kind, items, load: load(items) }));
}
