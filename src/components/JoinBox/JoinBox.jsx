import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Modal from '../Modal/Modal';
import { useApp } from '../../context/AppContext';
import { formatFee } from '../../utils/helpers';
import { getErrorMessage, useApiMode } from '../../services/api';
import styles from './JoinBox.module.css';

// `compact` is the card version: same steps and checks, shorter labels.
function JoinBox({ prize, compact = false }) {
  const { user, status, joined, joinPrize, earnBonus } = useApp();
  const navigate = useNavigate();
  const [popup, setPopup] = useState(null); // 'login' | 'confirm' | 'success' | 'earn'
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const idempotencyKeyRef = useRef(null);

  const fee = formatFee(prize.entryFee, prize.currency);
  const balance = user ? user.balances[prize.currency] : 0;
  const enough = balance >= prize.entryFee;
  const hasJoined = user && joined.includes(prize.id);
  const shortfall = Math.max(0, prize.entryFee - balance);
  const bonusAmount = Math.max(200, Math.ceil(shortfall / 100) * 100);
  const closePopup = () => {
    if (!joining) {
      idempotencyKeyRef.current = null;
      setError('');
      setPopup(null);
    }
  };

  async function handleConfirm() {
    setJoining(true);
    setError('');
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
    try {
      await joinPrize(prize, idempotencyKeyRef.current);
      idempotencyKeyRef.current = null;
      setPopup('success');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setJoining(false);
    }
  }

  function handleEarnDemo() {
    earnBonus(prize.currency, bonusAmount);
    setPopup('confirm');
  }

  function renderButton() {
    if (compact && status !== 'active') {
      return (
        <Link to={`/giveaway/${prize.slug}`} className="btn btn-outline-green w-100">
          {status === 'ended' ? 'View results' : 'Preview'}
        </Link>
      );
    }
    if (status === 'upcoming') {
      return <button className="btn btn-green w-100" disabled>Opens soon</button>;
    }
    if (status === 'ended') {
      return <Link to="/#winners" className="btn btn-green w-100">View winners</Link>;
    }
    if (!user) {
      return <button className="btn btn-green w-100" onClick={() => setPopup('login')}>{compact ? 'Join Now' : `Join for ${fee}`}</button>;
    }
    if (hasJoined) {
      return <div className={styles.joined}>✓ {compact ? "You're in" : "You're participating in this giveaway"}</div>;
    }
    if (!enough && compact) {
      return (
        <button type="button" className="btn btn-outline-green w-100" onClick={() => setPopup('earn')}>
          {formatFee(shortfall, prize.currency)} short
        </button>
      );
    }
    if (!enough) {
      return (
        <>
          <p className={styles.error}>
            Not enough balance. You need {formatFee(shortfall, prize.currency)} more.
          </p>
          <button type="button" className="btn btn-outline-green w-100" onClick={() => setPopup('earn')}>
            Earn more
          </button>
        </>
      );
    }
    return (
      <button
        className="btn btn-green w-100"
        onClick={() => {
          setError('');
          setPopup('confirm');
        }}
      >
        {compact ? 'Join Now' : `Join for ${fee}`}
      </button>
    );
  }

  return (
    <div className={compact ? undefined : styles.box}>
      {!compact && user && status === 'active' && !hasJoined && (
        <p className={styles.balance}>
          Your balance: <strong>{formatFee(balance, prize.currency)}</strong>
        </p>
      )}

      {renderButton()}

      {popup === 'login' && (
        <Modal title="Login required" onClose={closePopup}>
          <p>Please log in to your VELOOP Rewards account before joining.</p>
          <button className="btn btn-green w-100" onClick={() => navigate(`/login?next=/giveaway/${prize.slug}`)}>
            Go to login
          </button>
        </Modal>
      )}

      {popup === 'confirm' && (
        <Modal title="Confirm participation" onClose={closePopup}>
          <p className="fw-semibold">{prize.name}</p>
          <div className={styles.row}><span>Entry fee</span><strong>{fee}</strong></div>
          <div className={styles.row}><span>Your balance</span><strong>{formatFee(balance, prize.currency)}</strong></div>
          <div className={styles.row}><span>After joining</span><strong>{formatFee(balance - prize.entryFee, prize.currency)}</strong></div>
          <p className={styles.note}>By continuing, you confirm that you have read the rules and terms.</p>
          {error && <p className={styles.error}>{error}</p>}
          <div className="d-flex gap-2">
            <button className="btn btn-outline-green flex-fill" onClick={closePopup} disabled={joining}>Cancel</button>
            <button className="btn btn-green flex-fill" onClick={handleConfirm} disabled={joining}>
              {joining ? 'Joining...' : 'Confirm & Join'}
            </button>
          </div>
        </Modal>
      )}

      {popup === 'success' && (
        <Modal title="You're in!" onClose={closePopup}>
          <p>Your entry for the {prize.name} has been recorded. {fee} was deducted.</p>
          <button className="btn btn-green w-100" onClick={closePopup}>Done</button>
        </Modal>
      )}

      {popup === 'earn' && (
        <Modal title="Earn more rewards" onClose={closePopup}>
          <p className="mb-2">
            You need <strong>{formatFee(shortfall, prize.currency)}</strong> more to join {prize.name}.
          </p>
          <ul className={styles.earnList}>
            <li>Complete daily VELOOP tasks and streaks</li>
            <li>Refer a friend after they verify their account</li>
            <li>Check seasonal bonus challenges</li>
          </ul>
          {!useApiMode && (
            <button type="button" className="btn btn-green w-100" onClick={handleEarnDemo}>
              Claim demo bonus (+{formatFee(bonusAmount, prize.currency)})
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}

export default JoinBox;
