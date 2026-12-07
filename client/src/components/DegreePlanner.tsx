import { CheckCircleFilled, LoadingOutlined, SwapOutlined, WarningFilled } from '@ant-design/icons';
import { Popconfirm, Select } from 'antd';
import { CSSProperties, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useLang } from '../i18n/LangContext';
import {
  Band, buildRules, candidates, Ctx, DEFAULT_ENTRY, Degree, degreeFor, DEGREES, Entry, Item, load as loadOf, Load, maxCourses, nextOptions, nextTerm, Option, progress,
  ProgramCode, roadmap, suggest, termKey,
} from '../lib/degree';
import { currentSemester } from '../lib/grades';
import type { PlanStore } from '../lib/planStore';
import type { Plan } from '../lib/types';
import { useAuth } from '../redux/store';

export interface CatalogueCourse {
  code: string;
  title: string;
  credits?: number;
  prerequisites?: string[];
  recommended?: string[];
  programPrerequisites?: { program: string; codes: string[] }[];
}

const FAILED = ['F', 'I', 'W'];
const TERM_ORDER = ['Spring', 'Summer', 'Fall'];

function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode: keep it for this visit only */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

/** Everything the degree tools need, worked out once from the plan and the catalogue. */
export function useDegree(plan: Plan, courses: CatalogueCourse[]) {
  const { user } = useAuth();
  const [program, setProgram] = useStored<ProgramCode>('cc-degree-program', user?.department === 'CS' ? 'CS' : 'CSE');
  const [choices, setChoices] = useStored<Record<string, string>>(`cc-gened-choices-${program}`, {});
  const [chosenEntry, setEntry] = useStored<Entry | null>('cc-entry', null);
  // where the student started, read from their courses unless they set it themselves
  const detected = useMemo<Entry>(() => {
    const codes = new Set([...plan.records.map((r) => r.code), ...plan.semesters.flatMap((s) => s.courses.map((c) => c.code))]);
    return {
      eng: codes.has('ENG091') ? '091' : codes.has('ENG102') && !codes.has('ENG101') && codes.size > 0 ? '102' : DEFAULT_ENTRY.eng,
      mat: codes.has('MAT092') ? '092' : DEFAULT_ENTRY.mat,
    };
  }, [plan]);
  const entry = chosenEntry ?? detected;
  const value = useMemo(() => {
    const deg: Degree = degreeFor(DEGREES[program] ?? DEGREES.CSE, entry);
    const rules = buildRules(courses, deg.code);
    const known = new Set(courses.map((c) => c.code));
    const titles = Object.fromEntries(courses.map((c) => [c.code, c.title]));
    const passed = plan.records.filter((r) => r.counted && !FAILED.includes(r.grade));
    const done = [...new Set(passed.map((r) => r.code))];
    const terms = [...new Set(plan.records.map((r) => r.semester).filter(Boolean))].sort((a, b) => termKey(a) - termKey(b));
    const finished = terms.length || (done.length ? Math.round(plan.summary.credits / 12) : 0);
    const last = terms.at(-1);
    const after = last ?? (() => {
      // no grades yet: the term before the current one counts as the last one finished
      const [term, year] = currentSemester().split(' ');
      const i = TERM_ORDER.indexOf(term);
      return i === 0 ? `Fall ${Number(year) - 1}` : `${TERM_ORDER[i - 1]} ${year}`;
    })();
    const planned = plan.semesters
      .filter((s) => termKey(s.name) > termKey(after))
      .map((s) => ({ name: s.name, codes: s.courses.map((c) => c.code) }));
    // a new semester is never named in the past: the earliest is the one after the current term
    const notBefore = nextTerm(currentSemester());
    const ctx: Ctx = { deg, rules, done, planned, cgpa: plan.summary.cgpa, finished, after, choices, notBefore, entry };
    return { deg, ctx, known, titles, seed: user?._id ?? 'guest' };
  }, [program, courses, plan, choices, user?._id, entry]);
  return { ...value, program, setProgram, choices, setChoices, entry, setEntry, entryAuto: chosenEntry === null };
}

export type DegreeState = ReturnType<typeof useDegree>;

/* ---------------------------------------------------------------- bits */

const BAND_TONE: Record<Band, string> = {
  light: 'citron', manageable: 'citron', moderate: 'plum', heavy: 'amber', veryHeavy: 'coral', extreme: 'coral',
};

export function LoadChip({ load }: { load: Load }) {
  const { t, num } = useLang();
  return (
    <span className={`tag ${BAND_TONE[load.band]}`} title={t('degree.loadHint')}>
      {t('degree.loadIs', { n: num(load.score, 1), band: t(`degree.band_${load.band}`) })}
    </span>
  );
}

function Bar({ done, planned, need, label }: { done: number; planned: number; need: number; label: string }) {
  const pct = (n: number) => `${Math.min(100, (n / Math.max(need, 1)) * 100)}%`;
  return (
    <div className="deg-bar" role="img" aria-label={label}>
      <i className="on" style={{ width: pct(done) }} />
      <i className="next" style={{ width: pct(Math.min(planned, Math.max(0, need - done))) }} />
    </div>
  );
}

const itemLabel = (t: (k: string, v?: Record<string, string | number>) => string, i: Item) =>
  i.slot?.kind === 'stream' ? t('degree.slotStream', { stream: t(`degree.stream${i.slot.stream}`) })
    : i.slot?.kind === 'free' ? t('degree.slotFree')
      : i.slot?.kind === 'elective' ? t('degree.slotElective') : '';

/* ---------------------------------------------------------------- program picker */

export function ProgramPicker({ state }: { state: DegreeState }) {
  const { t } = useLang();
  return (
    <div className="row" style={{ gap: 8 }}>
      <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <label htmlFor="deg-program" className="small muted">{t('degree.program')}</label>
        <select id="deg-program" className="field" style={{ width: 'auto' }} value={state.program}
          onChange={(e) => state.setProgram(e.target.value as ProgramCode)}>
          {(Object.keys(DEGREES) as ProgramCode[]).map((p) => (
            <option key={p} value={p}>{t(`degree.program_${p}`)}</option>
          ))}
        </select>
      </span>
      <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <label htmlFor="deg-eng" className="small muted">{t('degree.entryEng')}</label>
        <select id="deg-eng" className="field" style={{ width: 'auto' }} value={state.entry.eng}
          onChange={(e) => state.setEntry({ ...state.entry, eng: e.target.value as Entry['eng'] })}>
          {(['091', '101', '102'] as const).map((c) => <option key={c} value={c}>{t(`degree.entryEng_${c}`)}</option>)}
        </select>
      </span>
      <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <label htmlFor="deg-mat" className="small muted">{t('degree.entryMat')}</label>
        <select id="deg-mat" className="field" style={{ width: 'auto' }} value={state.entry.mat}
          onChange={(e) => state.setEntry({ ...state.entry, mat: e.target.value as Entry['mat'] })}>
          {(['092', '110'] as const).map((c) => <option key={c} value={c}>{t(`degree.entryMat_${c}`)}</option>)}
        </select>
      </span>
      {state.entryAuto && <span className="small muted">{t('degree.entryAuto')}</span>}
    </div>
  );
}

/* ---------------------------------------------------------------- progress */

export function DegreeProgress({ state }: { state: DegreeState }) {
  const { t, num } = useLang();
  const { deg, ctx } = state;
  const p = useMemo(() => progress(deg, ctx.done, ctx.planned.flatMap((s) => s.codes), ctx.entry), [deg, ctx]);
  const pct = Math.round((p.earned / deg.total) * 100);
  return (
    <div className="stack" style={{ '--gap': '18px' } as CSSProperties}>
      <section className="card pad" aria-labelledby="deg-total">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 id="deg-total" style={{ fontSize: '1.25rem' }}>{t('degree.totalTitle', { program: deg.code })}</h2>
          <span className="small muted">{t('degree.totalLine', { done: num(p.earned), planned: num(p.planned), total: num(deg.total), pct: num(pct) })}</span>
        </div>
        <Bar done={p.earned} planned={p.planned} need={deg.total} label={t('degree.totalLine', { done: num(p.earned), planned: num(p.planned), total: num(deg.total), pct: num(pct) })} />
        <p className="small muted" style={{ marginTop: 8 }}>
          <span className="deg-key on" /> {t('degree.keyDone')} <span className="deg-key next" style={{ marginLeft: 12 }} /> {t('degree.keyPlanned')}
        </p>
      </section>

      <div className="grid grid-2">
        <section className="card pad" aria-labelledby="deg-groups">
          <h2 id="deg-groups" style={{ fontSize: '1.1rem' }}>{t('degree.groupsTitle')}</h2>
          <ul className="list-plain" style={{ marginTop: 10 }}>
            {p.groups.map((g) => (
              <li key={g.group} style={{ padding: '8px 0' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span>{t(`degree.group_${g.group}`)}</span>
                  <span className="small muted">{t('degree.creditsOf', { done: num(g.done), need: num(g.need) })}{g.planned ? ` · ${t('degree.plannedN', { n: num(g.planned) })}` : ''}</span>
                </div>
                <Bar done={g.done} planned={g.planned} need={g.need} label={`${t(`degree.group_${g.group}`)}: ${num(g.done)}/${num(g.need)}`} />
              </li>
            ))}
          </ul>
        </section>

        <section className="card pad" aria-labelledby="deg-streams">
          <h2 id="deg-streams" style={{ fontSize: '1.1rem' }}>{t('degree.streamsTitle')}</h2>
          <ul className="list-plain" style={{ marginTop: 10 }}>
            {p.streams.filter((s) => s.need > 0).map((s) => {
              const ok = s.done >= s.need;
              return (
                <li key={s.id} style={{ padding: '8px 0' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span>{t(`degree.stream${s.id}`)}</span>
                    <span className="small" style={{ color: ok ? 'var(--citron-ink)' : 'var(--ink-2)' }}>
                      {ok && <CheckCircleFilled />} {t('degree.coursesOf', { done: num(s.done), need: num(s.need) })}{s.planned ? ` · ${t('degree.plannedN', { n: num(s.planned) })}` : ''}
                    </span>
                  </div>
                  {s.missing.length > 0 && <span className="small muted">{t('degree.stillNeeds', { codes: s.missing.join(', ') })}</span>}
                </li>
              );
            })}
            <li style={{ padding: '8px 0' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span>{t('degree.freeGened')}</span>
                <span className="small muted">{t('degree.coursesOf', { done: num(p.freeGened.done), need: num(p.freeGened.need) })}{p.freeGened.planned ? ` · ${t('degree.plannedN', { n: num(p.freeGened.planned) })}` : ''}</span>
              </div>
              <span className="small muted">{t('degree.freeGenedHint')}</span>
            </li>
          </ul>
          <p className="small" style={{ marginTop: 10, color: p.residentialDone ? 'var(--citron-ink)' : 'var(--ink-2)' }}>
            {p.residentialDone ? <><CheckCircleFilled /> {t('degree.rsDone')}</> : t('degree.rsTodo')}
          </p>
          {p.remedial.map((r) => (
            <p key={r.code} className="small" style={{ marginTop: 6, color: r.done ? 'var(--citron-ink)' : 'var(--ink-2)' }}>
              {r.done && <CheckCircleFilled />} {t(r.done ? 'degree.remedialDone' : 'degree.remedialTodo', { code: r.code })}
            </p>
          ))}
        </section>
      </div>

      {p.other.length > 0 && (
        <p className="small muted"><WarningFilled style={{ color: 'var(--amber)' }} /> {t('degree.notCounted', { codes: p.other.join(', ') })}</p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- a row that may be an open seat */

function SlotPicker({ item, state, have, taken, value, onChange }: {
  item: Item; state: DegreeState; have: string[]; taken: string[]; value?: string; onChange: (code: string) => void;
}) {
  const { t } = useLang();
  const options = suggest(state.deg, item.slot!, have, state.known, state.seed, taken);
  const label = itemLabel(t, item);
  return (
    <Select size="small" className="deg-select" style={{ minWidth: 220, maxWidth: '100%' }} aria-label={label} showSearch optionFilterProp="label"
      value={value} placeholder={t('degree.pick')}
      options={(value && !options.includes(value) ? [value, ...options] : options).map((c) => ({ value: c, label: `${c} · ${state.titles[c] ?? ''}` }))}
      onChange={onChange} />
  );
}

/** What fills each open seat: the student's pick, or a suggestion nobody else in the list has taken. */
const fillSlots = (items: Item[], state: DegreeState, have: string[], picks: Record<string, string>) => {
  const taken = items.filter((i) => i.code && !i.slot).map((i) => i.code!);
  const out: Record<string, string> = {};
  for (const i of items) {
    if (!i.slot) continue;
    if (picks[i.key]) out[i.key] = picks[i.key];
  }
  for (const i of items) {
    if (!i.slot || out[i.key]) continue;
    const code = suggest(state.deg, i.slot, have, state.known, state.seed, [...taken, ...Object.values(out)])[0];
    if (code) out[i.key] = code;
  }
  return out;
};

const codesOf = (items: Item[], filled: Record<string, string>) =>
  items.map((i) => (i.slot ? filled[i.key] : i.code)).filter((c): c is string => !!c);

/* ---------------------------------------------------------------- next semester */

export function NextSemester({ state, setPlan, store }: { state: DegreeState; setPlan: (p: Plan) => void; store: PlanStore }) {
  const { t, num, errorText } = useLang();
  // the target is the first planned term from now on, or the next term; anything planned before
  // it counts as done by then
  const base = state.ctx;
  const upcoming = base.planned.find((s) => termKey(s.name) >= termKey(base.notBefore!));
  const term = upcoming?.name ?? (termKey(nextTerm(base.after)) >= termKey(base.notBefore!) ? nextTerm(base.after) : base.notBefore!);
  const before = base.planned.filter((s) => termKey(s.name) < termKey(term));
  const ctx = useMemo<Ctx>(() => ({
    ...base,
    done: [...base.done, ...before.flatMap((s) => s.codes)],
    planned: base.planned.filter((s) => termKey(s.name) >= termKey(term)),
    finished: base.finished + before.length,
  }), [base, term]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = ctx.finished + 1;
  const already = ctx.planned.find((s) => s.name === term)?.codes ?? [];
  // what this term is filled from: everything done or planned, except this term itself
  const have = [...ctx.done, ...ctx.planned.filter((s) => s.name !== term).flatMap((s) => s.codes)];
  const options = useMemo(() => nextOptions(ctx, already), [ctx, already.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const pool = useMemo(() => candidates(ctx, already), [ctx, already.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const [edited, setEdited] = useState<Record<string, Item[]>>({});
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => setEdited({}), [options]);

  const apply = async (o: Option, courses: string[]) => {
    setBusy(o.kind);
    try {
      const data = await store.saveSemesters('set', [{ name: term, courses }]);
      setPlan(data);
      toast.success(t('degree.applied', { term }));
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack" style={{ '--gap': '18px' } as CSSProperties}>
      <div className="card pad">
        <h2 style={{ fontSize: '1.2rem' }}>{t('degree.nextTitle', { term, n: num(n) })}</h2>
        <p className="small muted" style={{ marginTop: 4 }}>
          {t('degree.nextLead')} {t('degree.seatRule', { n: num(maxCourses(n, ctx.cgpa)) })}
        </p>
        {already.length > 0 && <p className="small" style={{ marginTop: 6, color: 'var(--amber)' }}>{t('degree.alreadyHas', { term, codes: already.join(', ') })}</p>}
      </div>
      {options.length === 0 ? (
        <p className="muted">{t('degree.nothingLeft')}</p>
      ) : (
        <div className="grid grid-2">
          {options.map((o) => {
            const items = edited[o.kind] ?? o.items;
            const filled = fillSlots(items, state, have, picks);
            const l = loadOf(items.map((i) => (i.slot && filled[i.key] ? { ...i, code: filled[i.key] } : i)));
            const spare = pool.filter((c) => !items.some((i) => i.key === c.key));
            return (
              <section key={o.kind} className="card pad deg-option" aria-labelledby={`opt-${o.kind}`}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 id={`opt-${o.kind}`} style={{ fontSize: '1.05rem' }}>{t(`degree.opt_${o.kind}`)}</h3>
                    <p className="small muted">{t(`degree.opt_${o.kind}Hint`)}</p>
                  </div>
                  <LoadChip load={l} />
                </div>
                <p className="small muted" style={{ marginTop: 6 }}>{t('degree.loadLine', { credits: num(l.credits), labs: num(l.labs) })}</p>
                <ul className="list-plain" style={{ marginTop: 8 }}>
                  {items.map((i, idx) => (
                    <li key={i.key} className="link-row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      {!i.slot ? (
                        <>
                          <Link to={`/courses/${i.code}`} className="code">{i.code}</Link>
                          <span style={{ flex: 1, minWidth: 120 }}>{state.titles[i.code!] ?? i.code}</span>
                        </>
                      ) : (
                        <span style={{ flex: 1, minWidth: 200 }}>
                          <span className="small muted" style={{ display: 'block' }}>{itemLabel(t, i)}</span>
                          <SlotPicker item={i} state={state} have={have} value={filled[i.key]}
                            taken={codesOf(items, filled).filter((c) => c !== filled[i.key])}
                            onChange={(code) => setPicks({ ...picks, [i.key]: code })} />
                        </span>
                      )}
                      {spare.length > 0 && (
                        <Select size="small" className="deg-select" value={null} suffixIcon={<SwapOutlined />} placeholder={t('degree.swap')} style={{ width: 120 }}
                          aria-label={`${t('degree.swap')}: ${i.code ?? itemLabel(t, i)}`} popupMatchSelectWidth={280}
                          options={spare.map((c) => ({ value: c.key, label: c.code ? `${c.code} · ${state.titles[c.code] ?? ''}` : itemLabel(t, c) }))}
                          onChange={(key) => {
                            const next = [...items];
                            next[idx] = spare.find((c) => c.key === key)!;
                            setEdited({ ...edited, [o.kind]: next });
                          }} />
                      )}
                    </li>
                  ))}
                </ul>
                <div className="row" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
                  <Popconfirm title={already.length ? t('degree.replaceQ', { term }) : t('degree.useQ', { term })} okText={t('degree.useIt')}
                    cancelText={t('common.cancel')} onConfirm={() => apply(o, codesOf(items, filled))}>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy !== null}>
                      {busy === o.kind && <LoadingOutlined />} {t('degree.useFor', { term })}
                    </button>
                  </Popconfirm>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- roadmap */

export function Roadmap({ state, setPlan, store }: { state: DegreeState; setPlan: (p: Plan) => void; store: PlanStore }) {
  const { t, num, errorText } = useLang();
  const [pace, setPace] = useState<'steady' | 'push'>('steady');
  const [busy, setBusy] = useState(false);
  const road = useMemo(() => roadmap({ ...state.ctx, pace }), [state.ctx, pace]);
  const ahead = road.filter((s) => !s.fixed);
  const thesisAt = road.findIndex((s) => s.items.some((i) => i.code === 'CSE400'));
  const credits = road.reduce((n, s) => n + s.load.credits, 0);
  const have = useMemo(() => [...state.ctx.done, ...state.ctx.planned.flatMap((s) => s.codes)], [state.ctx]);
  const filled = useMemo(() => fillSlots(road.flatMap((s) => s.items), state, have, state.choices), [road, state, have]);

  const addAll = async () => {
    setBusy(true);
    try {
      const semesters = ahead.map((s) => ({ name: s.name, courses: codesOf(s.items, filled) }));
      const data = await store.saveSemesters('set', semesters);
      setPlan(data);
      toast.success(t('degree.roadAdded', { n: num(semesters.length) }));
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ '--gap': '18px' } as CSSProperties}>
      <div className="card pad row" style={{ justifyContent: 'space-between', gap: 12 }}>
        <div style={{ flex: '1 1 320px' }}>
          <h2 style={{ fontSize: '1.2rem' }}>{t('degree.roadTitle', { n: num(road.at(-1)?.n ?? 0), term: road.at(-1)?.name ?? '' })}</h2>
          <p className="small muted">{t('degree.roadLead', { credits: num(credits) })}</p>
        </div>
        <div className="tabs" role="radiogroup" aria-label={t('degree.pace')}>
          {(['steady', 'push'] as const).map((p) => (
            <button key={p} type="button" role="radio" className="tab" aria-checked={pace === p} aria-selected={pace === p} onClick={() => setPace(p)}>
              {t(`degree.pace_${p}`)}
            </button>
          ))}
        </div>
        {ahead.length > 0 && (
          <Popconfirm title={t('degree.roadQ', { n: num(ahead.length) })} okText={t('degree.useIt')} cancelText={t('common.cancel')} onConfirm={addAll}>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy}>{busy && <LoadingOutlined />} {t('degree.roadAdd')}</button>
          </Popconfirm>
        )}
      </div>

      {road.length === 0 ? (
        <p className="muted">{t('degree.nothingLeft')}</p>
      ) : (
        <ol className="deg-road">
          {road.map((s, idx) => (
            <li key={s.name} className="card pad">
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <h3 style={{ fontSize: '1.05rem' }}>
                  {s.name} <span className="small muted">· {t('degree.nth', { n: num(s.n) })}</span>
                </h3>
                <div className="row" style={{ gap: 4 }}>
                  {s.fixed && <span className="tag plum">{t('degree.inPlan')}</span>}
                  {s.residential && <span className="tag citron">{t('degree.residential')}</span>}
                  {thesisAt > 0 && (idx === thesisAt - 1 || idx === thesisAt - 2) && <span className="tag">{t('degree.preThesis', { n: num(thesisAt - idx === 2 ? 1 : 2) })}</span>}
                  <LoadChip load={s.load} />
                </div>
              </div>
              <ul className="list-plain" style={{ marginTop: 8 }}>
                {s.items.map((i) => (
                  <li key={i.key} className="link-row" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    {!i.slot ? (
                      <>
                        <Link to={`/courses/${i.code}`} className="code">{i.code}</Link>
                        <span style={{ flex: 1 }}>{state.titles[i.code!] ?? i.code}</span>
                      </>
                    ) : (
                      <>
                        <span className="small muted" style={{ minWidth: 150 }}>{itemLabel(t, i)}</span>
                        <SlotPicker item={i} state={state} have={have} value={filled[i.key]}
                          taken={Object.entries(filled).filter(([k]) => k !== i.key).map(([, v]) => v)}
                          onChange={(code) => state.setChoices({ ...state.choices, [i.key]: code })} />
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      <p className="small muted">{t('degree.roadNote')}</p>
    </div>
  );
}
