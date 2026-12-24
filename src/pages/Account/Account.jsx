// Customer pages for the signed in member: wallet, profile and entry history.
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import PasswordForm from '../../components/PasswordForm/PasswordForm';
import { getErrorMessage, useApiMode } from '../../services/api';
import { formatFee, formatNumber, maskUserId } from '../../utils/helpers';
import styles from './Account.module.css';

const CLAIM_LABEL = { none: 'Not submitted', submitted: 'Submitted', processing: 'Processing', delivered: 'Completed', rejected: 'Rejected' };

// only the signed in member's own data; everyone else is sent to log in
function MemberPage({ title, children }) {
  const { user, authReady } = useApp();
  const { pathname } = useLocation();
  if (!authReady) return <main className="container section">Loading...</main>;
  if (!user) return <Navigate to={`/login?next=${pathname}`} replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return (
    <main className={`container ${styles.page}`}>
      <h1>{title}</h1>
      {children(user)}
    </main>
  );
}

function useHistory() {
  const { getHistory, user } = useApp();
  const [state, setState] = useState({ entries: null, error: '' });
  useEffect(() => {
    let live = true;
    if (user) {
      getHistory().then(
        (entries) => live && setState({ entries, error: '' }),
        (err) => live && setState({ entries: null, error: getErrorMessage(err) }),
      );
    }
    return () => { live = false; };
  }, [user?.id]);
  return state;
}

function History({ extra }) {
  const { entries, error } = useHistory();
  if (error) return <p className="text-danger" role="alert">{error}</p>;
  if (!entries) return <p className="text-muted">Loading...</p>;
  if (!entries.length) return <p className="text-muted">No entries yet. <Link to="/prizes">Browse prizes</Link></p>;
  return (
    <ul className={styles.list}>
      {entries.map((e) => (
        <li key={e.id}>
          <div>
            <strong>{e.prizeName}</strong>
            <span>{e.giveawayTitle} · {new Date(e.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
            {e.ticket && <span style={{ overflowWrap: 'anywhere' }}>Ticket {e.ticket} · <Link to={`/draw/${e.giveawayId}`}>Check the draw</Link></span>}
          </div>
          <div className={styles.right}>
            <strong>-{formatFee(e.amount, e.currency)}</strong>
            <span>{extra ? extra(e) : `Balance after: ${formatNumber(e.balanceAfter || 0)}`}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Wallet() {
  return (
    <MemberPage title="Wallet">
      {(user) => (
        <>
          <dl className={styles.balances}>
            {[['VEs', 'VE'], ['SVEs', 'SVE'], ['Tokens', 'TOKEN']].map(([label, key]) => (
              <div key={key}><dt>{label}</dt><dd>{formatNumber(user.balances?.[key] ?? 0)}</dd></div>
            ))}
          </dl>
          <p><Link to="/earn">Ways to earn</Link></p>
          <h2>Entry payments</h2>
          <History />
        </>
      )}
    </MemberPage>
  );
}

export function MyParticipations() {
  const { claimStatus, claimed } = useApp();
  const { giveaway } = useData();
  return (
    <MemberPage title="My participations">
      {() => (
        <>
          <History extra={(e) => (e.giveawayId === giveaway?.id && claimed ? `Claim: ${CLAIM_LABEL[claimStatus]}` : 'Entry recorded')} />
          <p className="mt-3"><Link to="/winners">See winners and claim a prize</Link></p>
        </>
      )}
    </MemberPage>
  );
}

export function Profile() {
  const { updateName, logout } = useApp();
  const [name, setName] = useState(null);
  const [message, setMessage] = useState('');

  async function save(e) {
    e.preventDefault();
    setMessage('');
    try {
      await updateName(name.trim());
      setName(null);
      setMessage('Saved.');
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  return (
    <MemberPage title="Profile">
      {(user) => (
        <>
          <p className="text-muted">Member ID {maskUserId(user.id)}</p>
          <form onSubmit={save} className={styles.form}>
            <label htmlFor="name">Display name</label>
            <input id="name" className="form-control" value={name ?? user.name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required />
            <button type="submit" className="btn btn-green" disabled={name === null}>Save</button>
          </form>
          {message && <p role="status">{message}</p>}
          {useApiMode && (
            <>
              <h2>Password</h2>
              <PasswordForm formClass={styles.form} />
            </>
          )}
          <ul className={styles.links}>
            <li><Link to="/wallet">Wallet</Link></li>
            <li><Link to="/my-participations">My participations</Link></li>
            <li><Link to="/support">Support</Link></li>
          </ul>
          <button type="button" className="btn btn-outline-green" onClick={logout}>Log out</button>
        </>
      )}
    </MemberPage>
  );
}
