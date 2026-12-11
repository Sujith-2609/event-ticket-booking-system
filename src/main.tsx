import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getSession, type Session } from './api.ts';
import { Brand, Icon, Poster } from './ui.tsx';
import { ActionDialog, type Action } from './actions.tsx';
import { Catalog, Bookings, Manage } from './catalog.tsx';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/dm-serif-text/latin-400.css';
import '@fontsource/dm-serif-text/latin-400-italic.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './style.css';

function Login({ onSession }: { onSession: (session: Session) => void }) {
  const [register, setRegister] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const data = new FormData(e.currentTarget);
    try {
      onSession(
        await api<Session>(
          '/auth/' + (register ? 'register' : 'login'),
          'POST',
          Object.fromEntries(data),
        ),
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-layout">
      <div className="login-art">
        <Poster
          genre="Concert"
          title="The live program"
          code="BOX OFFICE"
          large
        />
      </div>
      <section className="login-panel">
        <p className="eyebrow">
          <span className="live-dot" />
          TICKET OFFICE
        </p>
        <h1>{register ? 'Create an account.' : 'Welcome back.'}</h1>
        <p className="deck">
          {register
            ? 'Create your account to book seats and manage your tickets.'
            : 'Sign in to explore the program and book your tickets.'}
        </p>
        <form className="form-stack" onSubmit={submit}>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={register ? 8 : 1}
              maxLength={128}
              autoComplete={register ? 'new-password' : 'current-password'}
              required
            />
          </label>
          {register && <small>Use at least 8 characters.</small>}
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            <Icon name="arrow" />
          </button>
        </form>
        <button
          className="text-btn"
          onClick={() => {
            setRegister(!register);
            setError('');
          }}
        >
          {register ? 'Back to sign in' : 'Create an account'}
        </button>
      </section>
    </main>
  );
}
function App() {
  const [session, setSession] = useState(getSession),
    [page, setPage] = useState(location.hash.slice(1) || 'events');
  const [action, act] = useState<Action | null>(null),
    [rev, refresh] = useState(0),
    [notice, notify] = useState(''),
    [now, time] = useState(Date.now);
  function signOut() {
    sessionStorage.removeItem('boxoffice');
    setSession(null);
    act(null);
    location.hash = 'events';
    notify('');
  }
  useEffect(() => {
    const change = () => {
      setPage(location.hash.slice(1) || 'events');
      act(null);
    };
    const expired = () => {
      signOut();
      notify('Your session expired. Please sign in again.');
    };
    window.addEventListener('hashchange', change);
    window.addEventListener('session-expired', expired);
    const id = setInterval(() => time(Date.now()), 1000);
    return () => {
      clearInterval(id);
      window.removeEventListener('hashchange', change);
      window.removeEventListener('session-expired', expired);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(''), 6000);
      return () => clearTimeout(id);
    }
  }, [notice]);
  const props = { rev, act, now };
  return (
    <>
      <header className="topbar">
        <div className="shell nav-inner">
          <a href="#events" aria-label="Box Office home">
            <Brand />
          </a>
          {session && (
            <>
              <nav aria-label="Main navigation">
                {[
                  ['events', 'Explore events'],
                  ['bookings', 'My bookings'],
                  ...(session.user.role === 'admin'
                    ? [['manage', 'Manage events']]
                    : []),
                ].map(([id, label]) => (
                  <a
                    key={id}
                    href={'#' + id}
                    aria-current={id === page ? 'page' : undefined}
                  >
                    {label}
                  </a>
                ))}
              </nav>
              <button className="signout" onClick={signOut}>
                <Icon name="exit" size={16} />
                Sign out
              </button>
            </>
          )}
        </div>
      </header>
      {session ? (
        <main className="shell content">
          {page === 'bookings' ? (
            <Bookings {...props} />
          ) : page === 'manage' && session.user.role === 'admin' ? (
            <Manage {...props} />
          ) : (
            <Catalog {...props} />
          )}
        </main>
      ) : (
        <Login
          onSession={(value) => {
            sessionStorage.setItem('boxoffice', JSON.stringify(value));
            setSession(value);
            location.hash = 'events';
          }}
        />
      )}
      {notice && (
        <p className="toast" role="status">
          {notice}
        </p>
      )}
      {action && (
        <ActionDialog
          action={action}
          close={() => act(null)}
          done={(msg) => {
            act(null);
            refresh((i) => i + 1);
            notify(msg);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
