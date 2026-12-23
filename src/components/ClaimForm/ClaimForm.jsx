import { useState } from 'react';
import Modal from '../Modal/Modal';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { getErrorMessage } from '../../services/api';
import { CLAIM_DAYS } from '../../data/content';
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
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_TEXT = {
  submitted: 'Claim submitted ✓ Our team will process your prize.',
  processing: 'Prize verification in progress.',
  delivered: 'Prize delivered ✓',
  rejected: 'Claim rejected. Contact VELOOP support.',
};

// Shown only when the logged in user is in the winners list
function ClaimForm() {
  const { status, user, claimed, claimStatus, claimDetails, claimExpired, submitClaim, advanceClaimStatus } = useApp();
  const { prizes, currentWinners, giveaway } = useData();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const prize = user && prizes.find((p) => currentWinners?.[p.id]?.includes(user.id));

  if (status !== 'ended' || !user) return null;

  // only winners see anything here; everyone else gets the message in the Winners section
  if (!prize) return null;

  // the demo can "end" a giveaway early, so count from today when the end date is still ahead
  const closed = Math.min(new Date(giveaway.endDate).getTime(), Date.now());
  const deadline = new Date(closed + CLAIM_DAYS * 86400000);
  const expired = !claimed && (claimExpired || Date.now() > new Date(giveaway.endDate).getTime() + CLAIM_DAYS * 86400000);
  const deadlineText = deadline.toLocaleDateString('en-IN', { dateStyle: 'medium' });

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
              ? `${STATUS_TEXT[claimStatus] || STATUS_TEXT.submitted}${destinationText ? ` · ${destinationText}` : ''}`
              : expired
                ? 'Claim window expired.'
                : `${giveaway.title} · Winner ✓ · Claim by ${deadlineText}`}
          </p>

          {claimed && claimStatus !== 'rejected' && (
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

        {expired ? null : !claimed ? (
          <button className="btn btn-green" onClick={() => setOpen(true)}>Claim your prize</button>
        ) : (
          !['delivered', 'rejected'].includes(claimStatus) && (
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
            <p className="small text-muted">
              You won {prize.name} in {giveaway.title}. Claim by {deadlineText}.{' '}
              {prize.type === 'physical' ? 'We need your delivery details.' : 'Enter the email where you want to receive it.'}
            </p>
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
