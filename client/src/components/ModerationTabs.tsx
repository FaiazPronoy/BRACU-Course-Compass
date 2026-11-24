import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useLang } from '../i18n/LangContext';
import api from '../lib/api';
import { Empty, Loading } from './bits';

interface Report { _id: string; targetType: string; reason: string; detail: string; excerpt: string; createdAt: string; reporter?: { name: string } }
interface Entry { _id: string; actorName: string; action: string; detail: string; createdAt: string }

export function ReportsTab() {
  const { t, date, errorText } = useLang();
  const [rows, setRows] = useState<Report[] | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api.get('/admin/reports').then((r) => setRows(r.data)).catch(() => setRows([]));
  }, []);

  const resolve = async (id: string, action: 'remove' | 'dismiss') => {
    setBusy(id + action);
    try {
      await api.post(`/admin/reports/${id}/resolve`, { action });
      const { data } = await api.get('/admin/reports');
      setRows(data);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy('');
    }
  };

  if (!rows) return <Loading />;
  if (!rows.length) return <Empty title={t('compass.noReports')} />;
  return (
    <ul className="ruled">
      {rows.map((r) => (
        <li key={r._id} style={{ flexWrap: 'wrap' }}>
          <span className="tag coral">{t(`compass.reason${r.reason}`)}</span>
          <span className="ruled-main" style={{ flexBasis: 260 }}>
            {r.excerpt}
            <span className="small muted" style={{ display: 'block' }}>{r.targetType}, {r.reporter?.name}, {date(r.createdAt)}{r.detail ? `: ${r.detail}` : ''}</span>
          </span>
          <button type="button" className="btn btn-line btn-sm" disabled={!!busy} aria-busy={busy === `${r._id}dismiss`} onClick={() => resolve(r._id, 'dismiss')}>
            {busy === `${r._id}dismiss` && <span className="spinner" aria-hidden="true" />}{t('compass.dismiss')}
          </button>
          <button type="button" className="btn btn-danger btn-sm" disabled={!!busy} aria-busy={busy === `${r._id}remove`} onClick={() => resolve(r._id, 'remove')}>
            {busy === `${r._id}remove` && <span className="spinner" aria-hidden="true" />}{t('compass.remove')}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AuditTab() {
  const { t, date } = useLang();
  const [rows, setRows] = useState<Entry[] | null>(null);
  useEffect(() => {
    api.get('/admin/audit').then((r) => setRows(r.data)).catch(() => setRows([]));
  }, []);
  if (!rows) return <Loading />;
  if (!rows.length) return <Empty title={t('compass.noAudit')} />;
  return (
    <ul className="ruled">
      {rows.map((e) => (
        <li key={e._id}>
          <span className="date-chip">{date(e.createdAt, 'D MMM')}</span>
          <span className="ruled-main"><b>{e.actorName}</b> {e.action.replace(/_/g, ' ')}{e.detail ? `, ${e.detail}` : ''}</span>
        </li>
      ))}
    </ul>
  );
}
