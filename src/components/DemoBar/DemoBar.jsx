import { useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import styles from './DemoBar.module.css';

// Collapsed floating preview controls in the bottom-right corner
function DemoBar() {
  const [open, setOpen] = useState(false);
  const { status, setStatus, loggedIn, login, logout, lowBalance, setLowBalance, claimExpired, setClaimExpired, reset } = useApp();
  const { reload } = useData();
  const [failRequests, setFailRequests] = useState(localStorage.getItem('veloop-fail') === '1');

  function toggleFail(checked) {
    if (checked) localStorage.setItem('veloop-fail', '1');
    else localStorage.removeItem('veloop-fail');
    setFailRequests(checked);
    reload();
  }

  if (!open) {
    return (
      <button
        type="button"
        className={styles.fab}
        onClick={() => setOpen(true)}
        aria-label="Open preview controls"
        title="Preview states"
      >
        <SlidersHorizontal size={15} />
        <span>Preview</span>
      </button>
    );
  }

  return (
    <div className={styles.panel} role="region" aria-label="Preview controls">
      <div className={styles.header}>
        <strong>Preview state</strong>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={() => setOpen(false)}
          aria-label="Close preview controls"
        >
          <X size={15} />
        </button>
      </div>

      <label className={styles.field}>
        <span>Giveaway status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Active</option>
          <option value="ended">Ended</option>
          <option value="upcoming">Upcoming</option>
        </select>
      </label>

      <label className={styles.check}>
        <input type="checkbox" checked={loggedIn} onChange={(e) => (e.target.checked ? login() : logout())} />
        <span>Logged in</span>
      </label>

      <label className={styles.check}>
        <input type="checkbox" checked={lowBalance} onChange={(e) => setLowBalance(e.target.checked)} />
        <span>Low balance</span>
      </label>

      <label className={styles.check}>
        <input type="checkbox" checked={claimExpired} onChange={(e) => setClaimExpired(e.target.checked)} />
        <span>Claim window expired</span>
      </label>

      <label className={styles.check}>
        <input type="checkbox" checked={failRequests} onChange={(e) => toggleFail(e.target.checked)} />
        <span>Simulate API error</span>
      </label>

      <button type="button" className={styles.resetBtn} onClick={() => {
          reset();
          setFailRequests(false);
          reload();
        }}>
        Reset state
      </button>
    </div>
  );
}

export default DemoBar;
