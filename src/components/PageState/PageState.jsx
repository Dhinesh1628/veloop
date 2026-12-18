import { getErrorMessage } from '../../services/api';
import styles from './PageState.module.css';

export function LoadingPage() {
  return (
    <main className="container section" aria-busy="true" aria-label="Loading giveaway">
      <div className={styles.hero}>
        <div className={styles.text}>
          <span style={{ width: '35%' }} />
          <span style={{ width: '95%', height: 44 }} />
          <span style={{ width: '70%', height: 44 }} />
          <span style={{ width: '80%' }} />
          <span style={{ width: 160, height: 44 }} />
        </div>
        <div className={styles.showcase} />
      </div>
      <div className="row g-4 mt-4">
        {[1, 2, 3].map((n) => (
          <div key={n} className="col-12 col-md-6 col-lg-4">
            <div className={styles.card}>
              <div className={styles.media} />
              <div className={styles.text}>
                <span style={{ width: '60%', height: 20 }} />
                <span style={{ width: '40%' }} />
                <span style={{ width: '100%', height: 44 }} />
              </div>
            </div>
          </div>
        ))}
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
