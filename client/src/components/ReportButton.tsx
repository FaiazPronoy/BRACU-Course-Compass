import { FlagOutlined } from '@ant-design/icons';
import { Modal } from 'antd';
import { FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { useLang } from '../i18n/LangContext';
import api from '../lib/api';
import { useAuth } from '../redux/store';

const REASONS = ['abusive', 'personal', 'false', 'spam', 'other'] as const;

export default function ReportButton({ type, id }: { type: 'review' | 'comment' | 'thread' | 'answer'; id: string }) {
  const { t, errorText } = useLang();
  const { signedIn } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]>('abusive');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  if (!signedIn) return null;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/reports', { targetType: type, target: id, reason, detail });
      toast.success(t('compass.reportSent'));
      setOpen(false);
      setDetail('');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => setOpen(true)} aria-label={t('compass.reportTitle')}>
        <FlagOutlined /> {t('compass.report')}
      </button>
      <Modal open={open} onCancel={() => setOpen(false)} footer={null} title={t('compass.reportTitle')} destroyOnHidden>
        <form onSubmit={send} className="stack">
          <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 4 }}>
            <legend className="sr-only">{t('compass.reportTitle')}</legend>
            {REASONS.map((r) => (
              <label key={r} className="row" style={{ minHeight: 40 }}>
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                {t(`compass.reason${r}`)}
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor={`rp-${id}`} className="label">{t('compass.reportDetail')}</label>
            <textarea id={`rp-${id}`} className="field" rows={3} maxLength={300} value={detail} onChange={(e) => setDetail(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy} aria-busy={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}{t('compass.reportSend')}
          </button>
        </form>
      </Modal>
    </>
  );
}
