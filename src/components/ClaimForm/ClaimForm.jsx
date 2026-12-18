import { useState } from 'react';
import Modal from '../Modal/Modal';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { getErrorMessage } from '../../services/api';
import styles from './ClaimForm.module.css';

const addressFields = [
  { name: 'fullName', label: 'Full name', pattern: '.{3,}' },
  { name: 'phone', label: 'Phone number', type: 'tel', pattern: '[6-9][0-9]{9}', hint: '10 digit mobile number' },
  { name: 'address', label: 'Complete address', pattern: '.{10,}', hint: 'At least 10 characters' },
  { name: 'city', label: 'City' },
  { name: 'state', label: 'State' },
  { name: 'pin', label: 'PIN code', pattern: '[0-9]{6}', hint: '6 digits' },
];

const emailFields = [{ name: 'email', label: 'Email address', type: 'email' }];

// which fields to ask for depends on the prize type
const fieldsByType = {
  physical: addressFields,
  gift_card: emailFields,
  digital: emailFields,
};

const CLAIM_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'processing', label: 'Verifying' },
  { key: 'delivered', label: 'Dispatched' },
];

// Shown only when the logged in user is in the winners list
function ClaimForm() {
  const { status, user, claimed, claimStatus, claimDetails, submitClaim, advanceClaimStatus } = useApp();
  const { prizes, currentWinners } = useData();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const prize = user && prizes.find((p) => currentWinners?.[p.id]?.includes(user.id));

  if (status !== 'ended' || !user) return null;

  if (!prize) {
    return (
      <div className="container mb-4">
        <div className={styles.banner}>Thanks for participating! Better luck next time.</div>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const details = Object.fromEntries(new FormData(e.currentTarget).entries());
    setSending(true);
    setError('');
    try {
      await submitClaim(details);
      setOpen(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  async function handleRefreshStatus() {
    setRefreshing(true);
    setError('');
    try {
      await advanceClaimStatus();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }

  const activeStepIndex = CLAIM_STEPS.findIndex((s) => s.key === claimStatus);
  const destinationText = claimDetails?.email || (claimDetails?.city ? `${claimDetails.city}, ${claimDetails.state}` : null);
  const fields = fieldsByType[prize.type] || emailFields;

  return (
    <div className="container mb-4">
      <div className={styles.banner}>
        <div className={styles.bannerMain}>
          <h2>Congratulations! You won the {prize.name}</h2>
          <p>
            {claimed
              ? `Claim status: ${CLAIM_STEPS[Math.max(0, activeStepIndex)].label}${destinationText ? ` · ${destinationText}` : ''}`
              : 'Submit your details within 7 days.'}
          </p>

          {claimed && (
            <div className={styles.tracker} aria-label="Claim progress">
              {CLAIM_STEPS.map((step, index) => {
                const done = index <= activeStepIndex;
                return (
                  <span key={step.key} className={done ? styles.stepDone : styles.stepPending}>
                    {index + 1}. {step.label}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {!claimed ? (
          <button className="btn btn-green" onClick={() => setOpen(true)}>Claim your prize</button>
        ) : (
          claimStatus !== 'delivered' && (
            <button
              type="button"
              className="btn btn-outline-green btn-sm"
              onClick={handleRefreshStatus}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing...' : 'Refresh status'}
            </button>
          )
        )}
      </div>

      {open && (
        <Modal title="Claim your prize" onClose={() => setOpen(false)}>
          <form onSubmit={handleSubmit}>
            {fields.map((field) => {
              const hintId = field.hint ? `claim-hint-${field.name}` : undefined;
              return (
                <label key={field.name} className={styles.field}>
                  {field.label}
                  <input
                    className="form-control"
                    name={field.name}
                    type={field.type || 'text'}
                    pattern={field.pattern}
                    aria-describedby={hintId}
                    required
                  />
                  {field.hint && (
                    <small id={hintId} className="form-text text-muted d-block">
                      {field.hint}
                    </small>
                  )}
                </label>
              );
            })}
            {error && <p className="text-danger">{error}</p>}
            <button type="submit" className="btn btn-green w-100" disabled={sending}>
              {sending ? 'Submitting...' : 'Submit claim'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default ClaimForm;
