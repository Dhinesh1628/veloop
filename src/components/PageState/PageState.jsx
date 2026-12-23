import { useEffect, useState } from 'react';
import { getErrorMessage } from '../../services/api';
import styles from './PageState.module.css';

const MESSAGES = [
  "Preparing today's rewards...",
  'Checking active giveaways...',
  'Loading available prizes...',
  'Bringing your rewards closer...',
];

export function LoadingPage() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % MESSAGES.length), 1800);
    return () => clearInterval(timer);
  }, []);

  return (
    <main className={styles.loader} aria-busy="true">
      <div className={styles.gift} aria-hidden="true">
        <span className={styles.lid} />
        <span className={styles.base} />
        <span className={styles.coin} />
      </div>
      <p role="status">{MESSAGES[index]}</p>
      <div className={styles.skeletons} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </main>
  );
}

export function ErrorPage({ error, onRetry }) {
  return (
    <main className="container section text-center" role="alert">
      <h1 className={styles.errorTitle}>We couldn't load the giveaway</h1>
      <p className="text-muted">{getErrorMessage(error)}</p>
      <button type="button" className="btn btn-green" onClick={onRetry}>Try again</button>
    </main>
  );
}
