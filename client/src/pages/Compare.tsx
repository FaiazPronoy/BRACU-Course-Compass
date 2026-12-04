import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CodeChip, Loading, Meter, PageHead } from '../components/bits';
import { useLang } from '../i18n/LangContext';
import api from '../lib/api';
import type { CourseDetail } from '../lib/types';

const CODE = /^[A-Z]{2,3}\d{3}$/;

/** Two courses side by side, from the same data the course pages show. */
export default function Compare() {
  const { t, num } = useLang();
  const [params, setParams] = useSearchParams();
  const codes = [params.get('a') || '', params.get('b') || ''].map((c) => c.toUpperCase());
  const [draft, setDraft] = useState(codes);
  const [rows, setRows] = useState<(CourseDetail | null | 'missing')[]>([null, null]);

  useEffect(() => {
    setDraft(codes);
    codes.forEach((code, i) => {
      if (!CODE.test(code)) return setRows((r) => r.map((x, j) => (j === i ? null : x)));
      api.get(`/courses/${code}`)
        .then((res) => setRows((r) => r.map((x, j) => (j === i ? res.data : x))))
        .catch(() => setRows((r) => r.map((x, j) => (j === i ? 'missing' : x))));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setParams({ a: draft[0].trim().toUpperCase(), b: draft[1].trim().toUpperCase() });
  };

  const ready = rows.every((r) => r && r !== 'missing') ? (rows as CourseDetail[]) : null;
  const facts: [string, (c: CourseDetail) => React.ReactNode][] = [
    [t('compare.title'), (c) => c.title],
    [t('compare.credits'), (c) => num(c.credits)],
    [t('courses.rating'), (c) => (c.stats.reviews ? `${num(c.stats.rating, 1)} / 5` : t('courses.noReviews'))],
    [t('courses.difficulty'), (c) => (c.stats.reviews ? <Meter value={c.stats.difficulty} label={t('courses.difficulty')} hot /> : '')],
    [t('courses.workload'), (c) => (c.stats.reviews ? <Meter value={c.stats.workload} label={t('courses.workload')} hot /> : '')],
    [t('compare.reviews'), (c) => num(c.stats.reviews)],
    [t('compare.needs'), (c) => (c.prerequisites.length ? c.prerequisites.join(', ') : t('compare.none'))],
    [t('compare.opens'), (c) => (c.unlocks.length ? c.unlocks.map((u) => u.code).join(', ') : t('compare.none'))],
    [t('compare.faculty'), (c) => (c.faculties.length ? c.faculties.slice(0, 3).map((f) => f.faculty).join(', ') : t('compare.none'))],
  ];

  return (
    <div className="page">
      <PageHead title={t('compare.heading')} />
      <form onSubmit={submit} className="row compare-form" role="search">
        {[0, 1].map((i) => (
          <span key={i}>
            <label htmlFor={`cmp-${i}`} className="sr-only">{t('compare.course', { n: i + 1 })}</label>
            <input id={`cmp-${i}`} className="field mono" style={{ width: 130 }} value={draft[i]} placeholder={i ? 'CSE221' : 'CSE220'}
              onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)))} />
          </span>
        ))}
        <button type="submit" className="btn btn-primary">{t('compare.go')}</button>
      </form>

      {rows.some((r) => r === 'missing') && <p className="form-error" role="alert" style={{ marginTop: 16 }}>{t('compare.missing')}</p>}
      {!codes.every((c) => CODE.test(c)) ? (
        <p className="muted" style={{ marginTop: 16 }}>{t('compare.empty')}</p>
      ) : !ready ? (
        rows.some((r) => r === 'missing') ? null : <Loading rows={3} height={40} />
      ) : (
        <div className="table-scroll" style={{ marginTop: 20 }}>
          <table className="compare-table">
            <thead>
              <tr>
                <td />
                {ready.map((c) => <th key={c._id} scope="col"><CodeChip code={c.code} /></th>)}
              </tr>
            </thead>
            <tbody>
              {facts.map(([label, show]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {ready.map((c) => <td key={c._id}>{show(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 10 }}>{t('compare.note')} <Link to={`/courses/${ready[0].code}?tab=reviews`}>{ready[0].code}</Link>, <Link to={`/courses/${ready[1].code}?tab=reviews`}>{ready[1].code}</Link></p>
        </div>
      )}
    </div>
  );
}
