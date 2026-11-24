import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Brand, PasswordField } from '../components/bits';
import { useLang } from '../i18n/LangContext';
import api from '../lib/api';
import { updateUser } from '../redux/features/auth/authSlice';
import { useAppDispatch, useAuth } from '../redux/store';

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useLang();
  return (
    <div className="auth-page">
      <header className="auth-top"><Brand /></header>
      <main id="main" className="auth-main">
        <h1 className="center" style={{ fontSize: 'clamp(1.6rem, 4vw, 2.2rem)' }}>{title}</h1>
        <div className="card auth-card">{children}</div>
        <p className="center" style={{ marginTop: 14 }}><Link to="/login">{t('compass.backToSignIn')}</Link></p>
      </main>
    </div>
  );
}

const Busy = ({ on }: { on: boolean }) => (on ? <span className="spinner" aria-hidden="true" /> : null);

export function VerifyEmail() {
  const { t, errorText } = useLang();
  const [params] = useSearchParams();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [state, setState] = useState<'busy' | 'ok' | string>('busy');
  const sent = useRef(false);

  // the token is single use, so React's double effect in development must not spend it twice
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    api.post('/auth/verify', { token: params.get('token') || '' })
      .then(() => {
        setState('ok');
        if (user) dispatch(updateUser({ ...user, emailVerified: true }));
      })
      .catch((err) => setState(errorText(err)));
  }, [params, dispatch, user, errorText]);

  return (
    <Frame title={t('compass.verifying')}>
      <p role="status" className="center">
        <Busy on={state === 'busy'} />
        {state === 'busy' ? t('common.loading') : state === 'ok' ? t('compass.verified') : state}
      </p>
    </Frame>
  );
}

export function ForgotPassword() {
  const { t, errorText } = useLang();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/auth/forgot', { email: email.trim() });
      setNote(data.message);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame title={t('compass.forgotTitle')}>
      {note ? <p role="status">{note}</p> : (
        <form onSubmit={submit} className="stack">
          <div>
            <label htmlFor="fp-email" className="label">{t('auth.email')}</label>
            <input id="fp-email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@g.bracu.ac.bd" />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy} aria-busy={busy}><Busy on={busy} />{t('compass.forgotSend')}</button>
        </form>
      )}
    </Frame>
  );
}

export function ResetPassword() {
  const { t, errorText } = useLang();
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset', { token: params.get('token') || '', password });
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame title={t('compass.forgotTitle')}>
      {done ? <p role="status">{t('compass.passwordSaved')}</p> : (
        <form onSubmit={submit} className="stack">
          <PasswordField id="rp-pw" label={t('compass.newPassword')} value={password} onChange={setPassword} autoComplete="new-password" hint={t('auth.passwordHint')} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy} aria-busy={busy}><Busy on={busy} />{t('compass.savePassword')}</button>
        </form>
      )}
    </Frame>
  );
}
