import { CalculatorOutlined, CheckCircleFilled, CloseOutlined, DeleteOutlined, DownloadOutlined, LoadingOutlined, PlusOutlined, UploadOutlined, WarningFilled } from '@ant-design/icons';
import { Popconfirm, Select } from 'antd';
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Confirm, Empty, Loading, PageHead } from '../components/bits';
import { CatalogueCourse, DegreeProgress, DegreeState, LoadChip, NextSemester, ProgramPicker, Roadmap, useDegree } from '../components/DegreePlanner';
import RoutineBuilder from '../components/RoutineBuilder';
import { useLang } from '../i18n/LangContext';
import api from '../lib/api';
import { currentSemester, TERMS } from '../lib/grades';
import { creditsOf, load, maxCourses } from '../lib/degree';
import { accountStore, browserStore, PlanStore } from '../lib/planStore';
import type { Plan } from '../lib/types';
import { useLatest } from '../lib/useLatest';
import { useAuth } from '../redux/store';

function useCourses() {
  const [courses, setCourses] = useState<CatalogueCourse[]>([]);
  useEffect(() => {
    api.get('/courses').then((r) => setCourses(r.data)).catch(() => {});
  }, []);
  return courses;
}

function SemesterPlan({ plan, setPlan, courses, degree, store }: { plan: Plan; setPlan: (p: Plan) => void; courses: CatalogueCourse[]; degree: DegreeState; store: PlanStore }) {
  const { t, num, errorText } = useLang();
  const [params, setParams] = useSearchParams();
  const year = new Date().getFullYear();
  const [term, setTerm] = useState<string>(TERMS[0]);
  const [termYear, setTermYear] = useState(year + (new Date().getMonth() >= 8 ? 1 : 0));
  const pending = useRef(params.get('add'));

  const call = async (fn: () => Promise<Plan>, ok?: string) => {
    try {
      const data = await fn();
      setPlan(data);
      if (ok) toast.success(ok);
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  const latest = useLatest({ plan, call, setParams, t, errorText, store });

  useEffect(() => {
    const { plan, call, setParams, t, errorText, store } = latest.current;
    const code = pending.current;
    if (!code) return;
    pending.current = null;
    setParams({}, { replace: true });
    if (plan.records.some((r) => r.code === code && r.counted && !['F', 'I', 'W'].includes(r.grade))) return void toast.info(t('planner.alreadyPassed', { code }));
    if (plan.semesters.some((s) => s.courses.some((c) => c.code === code))) return void toast.info(t('planner.alreadyPlanned', { code }));
    (async () => {
      let first = plan.semesters[0];
      if (!first) {
        const data = await store.addSemester(currentSemester()).catch((err) => {
          toast.error(errorText(err));
          return null;
        });
        if (!data) return;
        first = data.semesters[0];
      }
      call(() => store.addCourse(first._id, code), `${code} → ${first.name}`);
    })();
  }, [latest]);

  const addSemester = (e: FormEvent) => {
    e.preventDefault();
    call(() => store.addSemester(`${term} ${termYear}`));
  };

  const planned = new Set(plan.semesters.flatMap((s) => s.courses.map((c) => c.code)));
  const passed = new Set(plan.records.filter((r) => r.counted && !['F', 'I', 'W'].includes(r.grade)).map((r) => r.code));
  // which semester of the degree each planned term is, for the five-course rule
  const nth = (name: string) => {
    const i = degree.ctx.planned.findIndex((x) => x.name === name);
    return i < 0 ? null : degree.ctx.finished + 1 + i;
  };
  const options = courses.filter((c) => !planned.has(c.code) && !passed.has(c.code)).map((c) => ({ value: c.code, label: `${c.code} · ${c.title}` }));

  return (
    <div className="stack" style={{ '--gap': '18px' } as React.CSSProperties}>
      <form onSubmit={addSemester} className="card pad row" aria-label={t('planner.addSemester')}>
        <label htmlFor="pl-term" className="sr-only">{t('planner.term')}</label>
        <select id="pl-term" className="field" style={{ width: 'auto' }} value={term} onChange={(e) => setTerm(e.target.value)}>
          {TERMS.map((x) => <option key={x} value={x}>{t(`planner.${x.toLowerCase()}`)}</option>)}
        </select>
        <label htmlFor="pl-year" className="sr-only">{t('planner.year')}</label>
        <select id="pl-year" className="field" style={{ width: 'auto' }} value={termYear} onChange={(e) => setTermYear(Number(e.target.value))}>
          {[0, 1, 2, 3, 4].map((i) => <option key={i} value={year + i}>{year + i}</option>)}
        </select>
        <button className="btn btn-primary"><PlusOutlined /> {t('planner.addSemester')}</button>
      </form>

      {plan.semesters.length === 0 ? (
        <Empty title={t('planner.noSemesters')} text={t('planner.noSemestersText')} />
      ) : (
        <div className="grid grid-2">
          {plan.semesters.map((s) => {
            const n = nth(s.name);
            const seats = n ? maxCourses(n, plan.summary.cgpa) : 4;
            const l = load(s.courses.map((c) => ({ code: c.code, credits: c.credits ?? creditsOf(c.code) })));
            return (
            <section key={s._id} className="card pad" aria-labelledby={`sem-${s._id}`}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 id={`sem-${s._id}`} style={{ fontSize: '1.25rem' }}>{s.name}</h2>
                <div className="row" style={{ gap: 4 }}>
                  {s.courses.length > 0 && <LoadChip load={l} />}
                  <span className={`tag ${s.courses.length > seats ? 'amber' : 'violet'}`}>{t('planner.creditsTotal', { n: num(s.credits) })}</span>
                  <Confirm title={t('planner.removeQ', { name: s.name })} onConfirm={() => call(() => store.removeSemester(s._id))}>
                    <button type="button" className="icon-btn" aria-label={`${t('planner.removeSemester')}: ${s.name}`}><DeleteOutlined /></button>
                  </Confirm>
                </div>
              </div>
              {s.courses.length > seats && (
                <p className="small" style={{ color: 'var(--amber)', marginTop: 6 }}>
                  {seats === 4 ? t('planner.tooMany', { n: num(n ?? 1) }) : t('planner.tooManyFive')}
                </p>
              )}
              <ul className="list-plain" style={{ marginTop: 8 }}>
                {s.courses.map((c) => (
                  <li key={c._id} className="link-row" style={{ alignItems: 'flex-start' }}>
                    <Link to={`/courses/${c.code}`} className="code">{c.code}</Link>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block' }}>{c.title}</span>
                      {c.missing.length > 0 ? (
                        <span className="small" style={{ color: 'var(--coral)', fontWeight: 700 }}><WarningFilled /> {t('planner.missing', { codes: c.missing.join(', ') })}</span>
                      ) : (
                        <span className="small" style={{ color: 'var(--lime-ink)' }}><CheckCircleFilled /> {t('planner.ready')}</span>
                      )}
                      {c.advised.length > 0 && (
                        <span className="small muted" style={{ display: 'block' }}>{t('planner.advised', { codes: c.advised.join(', ') })}</span>
                      )}
                    </span>
                    <span className="small muted">{num(c.credits)}</span>
                    <button type="button" className="icon-btn" aria-label={`${t('common.remove')}: ${c.code}`}
                      onClick={() => call(() => store.removeCourse(s._id, c._id))}><CloseOutlined /></button>
                  </li>
                ))}
              </ul>
              <label htmlFor={`add-${s._id}`} className="sr-only">{t('planner.addCourse')}</label>
              <Select id={`add-${s._id}`} showSearch optionFilterProp="label" style={{ width: '100%', marginTop: 10 }} placeholder={t('planner.addCoursePh')}
                value={null as string | null} options={options} onChange={(v: string) => call(() => store.addCourse(s._id, v))} />
            </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

const TABS = ['semesters', 'degree', 'next', 'road'] as const;
type Tab = (typeof TABS)[number];

interface SavedPlan {
  app: 'course-compass';
  version: 1;
  program: string;
  semesters: { name: string; courses: string[] }[];
  records?: { code: string; title: string; credits: number; grade: string; semester: string }[];
}

function PlanFile({ plan, setPlan, program, store }: { plan: Plan; setPlan: (p: Plan) => void; program: string; store: PlanStore }) {
  const { t, errorText } = useLang();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const save = () => {
    const data: SavedPlan = {
      app: 'course-compass',
      version: 1,
      program,
      semesters: plan.semesters.map((s) => ({ name: s.name, courses: s.courses.map((c) => c.code) })),
      records: plan.records.map(({ code, title, credits, grade, semester }) => ({ code, title, credits, grade, semester })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'course-compass-plan.json' });
    a.click();
    URL.revokeObjectURL(url);
  };

  const load = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      let data: SavedPlan;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw new Error(t('planner.badFile'));
      }
      if (data?.app !== 'course-compass' || !Array.isArray(data.semesters)) throw new Error(t('planner.badFile'));
      if (data.records?.length) await store.saveRecords(data.records);
      const next = await store.saveSemesters('replace', data.semesters);
      setPlan(next);
      toast.success(t('planner.imported'));
    } catch (err) {
      toast.error(err instanceof Error && !('response' in err) ? err.message : errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="row" style={{ gap: 6 }}>
      <button type="button" className="btn btn-line btn-sm" onClick={save}><DownloadOutlined /> {t('planner.export')}</button>
      <Popconfirm title={t('planner.importQ')} okText={t('planner.chooseFile')} cancelText={t('common.cancel')} onConfirm={() => input.current?.click()}>
        <button type="button" className="btn btn-line btn-sm" disabled={busy}>{busy ? <LoadingOutlined /> : <UploadOutlined />} {t('planner.import')}</button>
      </Popconfirm>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={load} />
    </div>
  );
}

function PlannerBody({ plan, setPlan, courses, store }: { plan: Plan; setPlan: (p: Plan) => void; courses: CatalogueCourse[]; store: PlanStore }) {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const degree = useDegree(plan, courses);
  const tab: Tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'semesters';

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <ProgramPicker state={degree} />
        <PlanFile plan={plan} setPlan={setPlan} program={degree.program} store={store} />
      </div>
      <div className="tabs scroll-tabs" role="tablist" style={{ marginBottom: 20 }}>
        {TABS.map((k) => (
          <button key={k} type="button" role="tab" className="tab" aria-selected={tab === k}
            onClick={() => setParams(k === 'semesters' ? {} : { tab: k }, { replace: true })}>{t(`planner.tab_${k}`)}</button>
        ))}
      </div>
      {tab === 'semesters' && (
        <>
          <SemesterPlan plan={plan} setPlan={setPlan} courses={courses} degree={degree} store={store} />
          <div style={{ marginTop: 28 }}>
            <RoutineBuilder codes={plan.semesters.flatMap((sem) => sem.courses.map((c) => c.code))} />
          </div>
        </>
      )}
      {tab === 'degree' && <DegreeProgress state={degree} />}
      {tab === 'next' && <NextSemester state={degree} setPlan={setPlan} store={store} />}
      {tab === 'road' && <Roadmap state={degree} setPlan={setPlan} store={store} />}
    </>
  );
}

export default function Planner() {
  const { t, num } = useLang();
  const [params] = useSearchParams();
  const { signedIn } = useAuth();
  const [plan, setPlan] = useState<Plan | null>(null);
  const courses = useCourses();
  // signed in: the plan is on the account; otherwise it lives in this browser
  const store = useMemo(() => (signedIn ? accountStore : browserStore(courses)), [signedIn, courses]);

  const loadPlan = useCallback(() => {
    if (!signedIn && !courses.length) return;
    store.load().then(setPlan).catch(() => {});
  }, [store, signedIn, courses.length]);
  useEffect(loadPlan, [loadPlan]);

  if (params.get('tab') === 'grades') return <Navigate to="/cgpa" replace />;
  if (!plan) return <div className="page"><Loading rows={3} /></div>;
  const s = plan.summary;

  return (
    <div className="page">
      <PageHead title={t('planner.title')} lead={t('planner.lead')} />

      <div className="card summary-strip" style={{ marginBottom: 22 }}>
        {[
          ['cgpa', s.cgpa != null ? num(s.cgpa, 2) : t('cgpa.none')],
          ['earned', num(s.credits)],
          ['attempted', num(s.attempted)],
          ['planned', num(s.planned)],
        ].map(([k, v]) => (
          <div key={k} className="stat">
            <b>{v}</b>
            <span>{t(`planner.${k}`)}</span>
          </div>
        ))}
        <div className="stat" style={{ justifyContent: 'center' }}>
          <Link to="/cgpa" className="btn btn-line btn-sm"><CalculatorOutlined /> {t('planner.toCgpa')}</Link>
        </div>
      </div>

      {store.saved === 'browser' && (
        <p className="card pad small" style={{ marginBottom: 18 }}>
          {t('planner.guest')} <Link to="/login" state={{ from: '/planner' }}>{t('planner.guestSignIn')}</Link>
        </p>
      )}
      <PlannerBody plan={plan} setPlan={setPlan} courses={courses} store={store} />
    </div>
  );
}
