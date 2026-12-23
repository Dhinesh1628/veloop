import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Modal from '../Modal/Modal';
import NotifyButton from '../NotifyButton/NotifyButton';
import { useApp } from '../../context/AppContext';
import { formatFee } from '../../utils/helpers';
import { getErrorMessage } from '../../services/api';
import styles from './JoinBox.module.css';

// Cards only ever link to the prize page. Joining happens there, after the fee and terms are visible.
export function CardAction({ prize }) {
  const { user, status, joined } = useApp();
  const hasJoined = Boolean(user && joined.includes(prize.id));
  const entered = Boolean(user && (joined.length > 0 || user.role === 'admin'));
  const label =
    status === 'ended' ? 'View results' : status === 'upcoming' ? 'View Giveaway' : hasJoined ? "You're in ✓" : entered ? 'View Giveaway' : 'Join Giveaway';
  return (
    <Link
      to={`/giveaway/${prize.slug}`}
      className={`btn w-100 ${status === 'active' && !entered ? 'btn-green' : 'btn-outline-green'}`}
      aria-label={`${label}: ${prize.name}`}
    >
      {label}
    </Link>
  );
}

function JoinBox({ prize }) {
  const { user, status, joined, joinPrize } = useApp();
  const navigate = useNavigate();
  const [popup, setPopup] = useState(null); // 'login' | 'confirm' | 'success'
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const keyRef = useRef(null);

  const fee = formatFee(prize.entryFee, prize.currency);
  const unit = formatFee(0, prize.currency).replace('0 ', '');
  const balance = user ? user.balances[prize.currency] : 0;
  const hasJoined = Boolean(user && joined.includes(prize.id));
  const enteredOther = Boolean(user && !hasJoined && joined.length > 0);
  const shortfall = Math.max(0, prize.entryFee - balance);
  const login = `/login?next=/giveaway/${prize.slug}`;

  const closePopup = () => {
    if (joining) return;
    keyRef.current = null;
    setError('');
    setPopup(null);
  };

  async function handleConfirm() {
    setJoining(true);
    setError('');
    keyRef.current ||= crypto.randomUUID();
    try {
      await joinPrize(prize, keyRef.current);
      keyRef.current = null;
      setPopup('success');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setJoining(false);
    }
  }

  function renderAction() {
    if (status === 'upcoming') return <NotifyButton />;
    if (status === 'ended') {
      return (
        <>
          <p className={styles.state}>This giveaway has ended.</p>
          <Link to="/#winners" className="btn btn-green w-100">View winners</Link>
        </>
      );
    }
    if (!user) {
      return (
        <button type="button" className="btn btn-green w-100" onClick={() => setPopup('login')}>
          Login / Sign up to participate
        </button>
      );
    }
    if (user.role === 'admin') {
      return (
        <div className={styles.joined}>
          <strong>You're signed in as an admin</strong>
          <span>Admin accounts manage giveaways and can't enter them.</span>
          <Link to="/admin">Open the admin dashboard</Link>
        </div>
      );
    }
    if (hasJoined) {
      return (
        <div className={styles.joined}>
          <strong>✓ You're already participating</strong>
          <span>Your entry has been recorded. Your entries in this giveaway: 1</span>
          <Link to="/my-participations">View all my entries</Link>
        </div>
      );
    }
    if (enteredOther) {
      return (
        <div className={styles.joined}>
          <strong>You've already entered this giveaway</strong>
          <span>Each account gets one entry per giveaway, for one prize.</span>
          <Link to="/my-participations">View my entry</Link>
        </div>
      );
    }
    if (shortfall > 0) {
      return (
        <>
          <p className={styles.error}>
            Insufficient {unit}. You need {formatFee(shortfall, prize.currency)} more to participate.
          </p>
          <Link to={`/earn?currency=${prize.currency}`} className="btn btn-green w-100">Earn more {unit}</Link>
        </>
      );
    }
    return (
      <>
        <p className={styles.enough}>✓ You have enough {unit}</p>
        <button type="button" className="btn btn-green w-100" onClick={() => setPopup('confirm')}>
          Join Giveaway – {fee}
        </button>
      </>
    );
  }

  return (
    <div className={styles.box}>
      <div className={styles.row}><span>Entry fee</span><strong>{fee}</strong></div>
      {user && user.role !== 'admin' && status === 'active' && !hasJoined && (
        <div className={styles.row}><span>Your balance</span><strong>{formatFee(balance, prize.currency)}</strong></div>
      )}
      <div className={styles.action}>{renderAction()}</div>

      {popup === 'login' && (
        <Modal title="Login required" onClose={closePopup}>
          <p>Please login to your VELOOP Rewards account before participating in this giveaway.</p>
          <button type="button" className="btn btn-green w-100 mb-2" onClick={() => navigate(login)}>Login</button>
          <button type="button" className="btn btn-outline-green w-100" onClick={() => navigate(`${login}&signup=1`)}>
            Create account
          </button>
        </Modal>
      )}

      {popup === 'confirm' && (
        <Modal title="Confirm participation" onClose={closePopup}>
          <p className="fw-semibold">{prize.name}</p>
          <div className={styles.row}><span>Entry fee</span><strong>{fee}</strong></div>
          <div className={styles.row}><span>Your balance</span><strong>{formatFee(balance, prize.currency)}</strong></div>
          <div className={styles.row}><span>Balance after joining</span><strong>{formatFee(balance - prize.entryFee, prize.currency)}</strong></div>
          <p className={styles.note}>You get one entry per giveaway, so this is your only pick.</p>
          <p className={styles.note}>By continuing, you confirm that you have reviewed the giveaway rules and terms.</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-green flex-fill" onClick={closePopup} disabled={joining}>Cancel</button>
            <button type="button" className="btn btn-green flex-fill" onClick={handleConfirm} disabled={joining}>
              {joining ? <><span className={styles.spinner} aria-hidden="true" /> Joining Giveaway...</> : 'Confirm & Join'}
            </button>
          </div>
        </Modal>
      )}

      {popup === 'success' && (
        <Modal title="You're in!" onClose={closePopup}>
          <div className={styles.tick} aria-hidden="true">✓</div>
          <p className="text-center">Your participation for the {prize.name} giveaway has been successfully recorded.</p>
          <div className={styles.row}><span>Entry fee</span><strong>{fee}</strong></div>
          <p className={styles.note}>Good luck!</p>
          <button type="button" className="btn btn-green w-100" onClick={closePopup}>View Giveaway</button>
        </Modal>
      )}
    </div>
  );
}

export default JoinBox;
