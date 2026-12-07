import { ArrowRightOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CodeChip, Loading, Meter, Stars } from '../components/bits';
import CompassArt from '../components/CompassArt';
import { useLang } from '../i18n/LangContext';
import api from '../lib/api';
import { Bearing, bearingOf, DEGREES } from '../lib/bearing';
import type { CalendarEvent, Course, CourseRef, Note, Review, Todo } from '../lib/types';
import { useAuth } from '../redux/store';

function ReviewRow({ r }: { r: Review }) {
  const { t, ago } = useLang();
  const course = r.course as CourseRef;
  return (
    <li className="feed-row">
      <div className="feed-side">
        <CodeChip code={course.code} />
        <Stars value={r.rating} />
      </div>
      <div className="feed-body">
        <p className="prose feed-text">{r.body}</p>
        <p className="small muted feed-meta">
          <span className="tag opinion">{t('review.opinion')}</span>
          <span>{r.author?.name}, {ago(r.createdAt)}</span>
          <Link to={`/faculty/${r.faculty}`} className="tag">{r.faculty}</Link>
        </p>
        <span className="sr-only">{t('review.took', { semester: r.semester, faculty: r.faculty })}</span>
      </div>
    </li>
  );
}

function Landing() {
  const { t, num } = useLang();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [depts, setDepts] = useState<string[]>([]);
  const [recent, setRecent] = useState<Review[] | null>(null);
  const [top, setTop] = useState<Course[] | null>(null);

  useEffect(() => {
    api.get('/courses?sort=reviews').then((r) => setTop(r.data.slice(0, 6))).catch(() => setTop([]));
    api.get('/departments').then((r) => setDepts(r.data)).catch(() => {});
    api.get('/reviews/recent?limit=6').then((r) => setRecent(r.data)).catch(() => setRecent([]));
  }, []);

  const search = (e: FormEvent) => {
    e.preventDefault();
    const code = q.trim().toUpperCase().replace(/\s+/g, '');
    if (/^[A-Z]{2,3}\d{3}$/.test(code)) return navigate(`/courses/${code}`);
    const next = new URLSearchParams();
    if (q.trim()) next.set('search', q.trim());
    if (dept) next.set('dept', dept);
    navigate(`/courses?${next}`);
  };

  const features = [
    { h: 'landing.f1', p: 'landing.f1t', to: '/courses' },
    { h: 'landing.f2', p: 'landing.f2t', to: '/forum' },
    { h: 'landing.f3', p: 'landing.f3t', to: '/planner' },
    { h: 'landing.f4', p: 'landing.f4t', to: '/cgpa' },
    { h: 'landing.f5', p: 'landing.f5t', to: '/study' },
    { h: 'landing.f6', p: 'landing.f6t', to: '/courses' },
  ];

  return (
    <>
      <section className="page home-split">
        <div className="home-search">
        <h1>{t('landing.title')}</h1>
        <p className="muted home-lead">{t('landing.lead')}</p>

        <form onSubmit={search} role="search" className="search-panel">
          <div className="search-main">
            <label htmlFor="hero-search" className="sr-only">{t('landing.searchLabel')}</label>
            <SearchOutlined aria-hidden="true" />
            <input id="hero-search" className="field" placeholder={t('landing.searchPh')}
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <label htmlFor="hero-dept" className="sr-only">{t('courses.dept')}</label>
          <select id="hero-dept" className="field" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">{t('courses.allDepts')}</option>
            {depts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <button className="btn btn-primary">{t('landing.go')}</button>
        </form>

        <div className="chips quick" aria-label={t('landing.quick')}>
          <span className="muted small">{t('landing.quick')}</span>
          <Link className="chip" to="/courses?sort=easiest">{t('courses.sortEasiest')}</Link>
          <Link className="chip" to="/courses?sort=reviews">{t('courses.sortReviews')}</Link>
          {['CSE', 'MAT', 'PHY', 'ENG'].filter((d) => depts.includes(d)).map((d) => (
            <Link key={d} className="chip" to={`/courses?dept=${d}`}>{d}</Link>
          ))}
        </div>
        </div>

        <div className="center home-art">
          <CompassArt swing />
        </div>
      </section>

      <section className="page" style={{ paddingTop: 0 }}>
        <aside className="card top-courses" aria-labelledby="top-title">
          <div className="top-head">
            <h2 id="top-title">{t('landing.topTitle')}</h2>
            <Link to="/courses?sort=reviews" className="small">{t('landing.recentAll')}</Link>
          </div>
          {top === null ? <Loading rows={4} height={36} /> : (
            <table className="top-table">
              <thead>
                <tr>
                  <th scope="col">{t('landing.colCourse')}</th>
                  <th scope="col">{t('courses.rating')}</th>
                  <th scope="col">{t('courses.difficulty')}</th>
                </tr>
              </thead>
              <tbody>
                {top.map((c) => (
                  <tr key={c._id}>
                    <th scope="row">
                      <Link to={`/courses/${c.code}`}><span className="code">{c.code}</span> <span className="top-name">{c.title}</span></Link>
                    </th>
                    <td>{c.stats.reviews ? <><b>{num(c.stats.rating, 1)}</b> <span className="muted small">{t('common.reviews', { n: c.stats.reviews })}</span></> : <span className="muted small">{t('courses.noReviews')}</span>}</td>
                    <td>{c.stats.reviews ? <Meter value={c.stats.difficulty} label={t('courses.difficulty')} hot /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </aside>
      </section>

      <section className="page" style={{ paddingTop: 0 }}>
        <div className="page-head with-action">
          <h2 style={{ fontSize: 'clamp(1.4rem, 3vw, 1.8rem)' }}>{t('landing.recentTitle')}</h2>
          <Link to="/courses" className="btn btn-line">{t('landing.recentAll')} <ArrowRightOutlined /></Link>
        </div>
        {recent === null ? <Loading rows={2} height={160} /> : (
          <ul className="feed">{recent.map((r) => <ReviewRow key={r._id} r={r} />)}</ul>
        )}
      </section>

      <section className="page" style={{ paddingTop: 0 }}>
        <h2 style={{ fontSize: 'clamp(1.4rem, 3vw, 1.8rem)', marginBottom: 16 }}>{t('landing.featTitle')}</h2>
        <ul className="feature-rows">
          {features.map((f) => (
            <li key={f.h}>
              <Link to={f.to}>
                <span><b>{t(f.h)}</b><span className="muted">{t(f.p)}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

    </>
  );
}

interface Suggestion { code: string; title: string; unlocks: number; reasons: string[] }

interface DashData {
  tasks: Todo[];
  openTasks: number;
  overdue: number;
  dueSoon: number;
  events: CalendarEvent[];
  notes: Note[];
  saved: CourseRef[];
  unread: number;
  cgpa: number | null;
  plannedCount: number;
  missing: number;
  term: { name: string; credits: number; courses: (CourseRef & { credits?: number; missing: string[] })[] } | null;
  suggestions: Suggestion[];
}

export function dueLabel(deadline: string | null, t: (k: string, v?: Record<string, string | number>) => string) {
  if (!deadline) return '';
  const days = dayjs(deadline).startOf('day').diff(dayjs().startOf('day'), 'day');
  if (days < 0) return t('time.overdue', { n: -days });
  if (days === 0) return t('time.today');
  if (days === 1) return t('time.tomorrow');
  return t('time.inDays', { n: days });
}

function VerifyBar() {
  const { t, errorText } = useLang();
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const send = async () => {
    setState('busy');
    try {
      await api.post('/auth/resend-verification');
      setState('sent');
    } catch (err) {
      setState('idle');
      toast.error(errorText(err));
    }
  };
  return (
    <p className="verify-bar" role="status">
      <span>{state === 'sent' ? t('compass.sent') : t('compass.verify')}</span>
      {state !== 'sent' && <button type="button" className="btn btn-line btn-sm" onClick={send} disabled={state === 'busy'} aria-busy={state === 'busy'}>{state === 'busy' && <span className="spinner" aria-hidden="true" />}{t('compass.resend')}</button>}
    </p>
  );
}

function Dashboard() {
  const { t, num, date } = useLang();
  const { user } = useAuth();
  const [data, setData] = useState<DashData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api.get('/me/dashboard').then((r) => setData(r.data)).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  if (failed) {
    return (
      <div className="page">
        <p role="alert">{t('compass.loadFailed')}</p>
        <button type="button" className="btn btn-line btn-sm" style={{ marginTop: 10 }} onClick={load}>{t('compass.retry')}</button>
      </div>
    );
  }
  if (!data) return <div className="page"><Loading rows={4} /></div>;

  const kindTag: Record<string, string> = { exam: 'coral', quiz: 'amber', assignment: 'plum', lab: 'citron', class: '', other: '' };
  const termCourses = data.term?.courses ?? [];
  const yours = [...termCourses.map((c) => c.code), ...data.saved.map((c) => c.code)].filter((c, i, all) => all.indexOf(c) === i);
  const facing = bearingOf({
    overdue: data.overdue, dueSoon: data.dueSoon, missing: data.missing, planned: data.plannedCount, courses: yours.length, cgpa: data.cgpa,
  });
  const bearings: { key: Bearing; to: string; label: string; value: string }[] = [
    { key: 'due', to: '/study', label: t('compass.due'), value: num(data.openTasks) },
    { key: 'courses', to: '/courses', label: t('compass.courses'), value: num(yours.length) },
    { key: 'plan', to: '/planner', label: t('compass.planned'), value: num(data.plannedCount) },
    { key: 'progress', to: '/cgpa', label: t('compass.progress'), value: data.cgpa != null ? num(data.cgpa, 2) : t('common.none') },
  ];
  const where = bearings.find((b) => b.key === facing)!.label;

  return (
    <div className="page dash">
      <h1 className="sr-only">{t('nav.home')}</h1>
      {user!.emailVerified === false && <VerifyBar />}

      <section className="dash-top">
        <nav className="dial" aria-label={t('compass.points', { where })}>
          <div className="dial-art"><CompassArt needle={DEGREES[facing]} chips={yours} swing /></div>
          {bearings.map((b) => (
            <Link key={b.key} to={b.to} className={`bearing b-${b.key}${b.key === facing ? ' on' : ''}`} aria-current={b.key === facing ? 'true' : undefined}>
              <b>{b.value}</b>
              <span>{b.label}</span>
            </Link>
          ))}
        </nav>

        <section className="dash-due" aria-labelledby="due-title">
          <div className="dash-head">
            <h2 id="due-title">{t('dash.tasks')}{data.overdue > 0 && <span className="tag coral">{t('dash.overdue', { n: data.overdue })}</span>}</h2>
            <Link to="/study" className="small">{t('dash.allTasks')}</Link>
          </div>
          {data.tasks.length === 0 ? (
            <p className="muted">{t('dash.noTasks')} <Link to="/study">{t('dash.addTask')}</Link></p>
          ) : (
            <ul className="ruled">
              {data.tasks.map((task) => {
                const late = task.deadline && dayjs(task.deadline).isBefore(dayjs().startOf('day'));
                return (
                  <li key={task._id}>
                    {task.course ? <span className="code">{task.course.code}</span> : <span className="code-gap" />}
                    <span className="ruled-main">{task.text}</span>
                    {task.priority === 'high' && <span className="tag coral">{t('study.high')}</span>}
                    {task.deadline && <span className={`small ruled-end ${late ? 'late' : 'muted'}`}>{dueLabel(task.deadline, t)}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </section>

      <div className="dash-grid">
        <section aria-labelledby="term-title">
          <div className="dash-head">
            <h2 id="term-title">{data.term ? t('compass.planFor', { name: data.term.name }) : t('dash.savedTitle')}</h2>
            <Link to="/planner" className="small">{t('compass.openPlanner')}</Link>
          </div>
          {termCourses.length ? (
            <ul className="ruled">
              {termCourses.map((c) => (
                <li key={c._id}>
                  <Link to={`/courses/${c.code}`} className="code">{c.code}</Link>
                  <span className="ruled-main">{c.title}</span>
                  {c.missing.length > 0 && <span className="tag amber">{t('compass.needs', { codes: c.missing.join(', ') })}</span>}
                </li>
              ))}
            </ul>
          ) : data.saved.length ? (
            <ul className="ruled">
              {data.saved.map((c) => <li key={c._id}><Link to={`/courses/${c.code}`} className="code">{c.code}</Link><span className="ruled-main">{c.title}</span></li>)}
            </ul>
          ) : <p className="muted">{t('compass.noTerm')} <Link to="/courses">{t('dash.findCourses')}</Link></p>}
        </section>

        <section aria-labelledby="next-title">
          <div className="dash-head"><h2 id="next-title">{t('compass.next')}</h2></div>
          {data.suggestions.length ? (
            <ul className="ruled">
              {data.suggestions.map((s) => (
                <li key={s.code}>
                  <Link to={`/courses/${s.code}`} className="code">{s.code}</Link>
                  <span className="ruled-main">{s.title}</span>
                  {s.reasons[0] && <span className="small muted ruled-end">{t(`compass.why${s.reasons[0]}`, { n: s.unlocks })}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="muted">{t('compass.noNext')}</p>}
        </section>

        <section aria-labelledby="up-title">
          <div className="dash-head">
            <h2 id="up-title">{t('dash.upcoming')}</h2>
            <Link to="/study?tab=calendar" className="small">{t('dash.calendar')}</Link>
          </div>
          {data.events.length === 0 ? <p className="muted">{t('dash.noEvents')}</p> : (
            <ul className="ruled">
              {data.events.map((ev) => (
                <li key={ev._id}>
                  <span className="date-chip"><b>{date(ev.date, 'D')}</b> {date(ev.date, 'MMM')}</span>
                  <span className="ruled-main">{ev.title}</span>
                  <span className={`tag ${kindTag[ev.kind]}`}>{t(`study.kinds.${ev.kind}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="notes-title">
          <div className="dash-head"><h2 id="notes-title">{t('dash.notes')}</h2></div>
          {data.notes.length === 0 ? <p className="muted">{t('dash.noNotes')}</p> : (
            <ul className="ruled">
              {data.notes.map((n) => (
                <li key={n._id}>
                  {n.course ? <span className="code">{n.course.code}</span> : <span className="code-gap" />}
                  <Link to={`/study?tab=notes&note=${n._id}`} className="ruled-main">{n.title || t('notes.untitled')}</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Home() {
  const { signedIn, user } = useAuth();
  return signedIn && user ? <Dashboard /> : <Landing />;
}
