import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useApiMode } from '../../services/api';
import { earnActivities, DRAFT_NOTE } from '../../data/content';
import { formatFee } from '../../utils/helpers';
import styles from '../../components/Trust/Trust.module.css';

const BONUS = 200;

function Earn() {
  const { user, earnBonus } = useApp();
  const [params] = useSearchParams();
  const asked = params.get('currency');
  const currency = ['VE', 'SVE', 'TOKEN'].includes(asked) ? asked : 'VE';
  const [added, setAdded] = useState(false);

  return (
    <main className="container section">
      <h1 className="section-heading">Ways to earn.</h1>
      <p className="section-text">Complete eligible activities to collect VEs, SVEs and Tokens.</p>
      <ul className={styles.grid}>
        {earnActivities.map((a) => (
          <li key={a.title}>
            <h3>{a.title}</h3>
            <p>{a.text} Earns {a.reward}.</p>
          </li>
        ))}
      </ul>
      <p className="text-center text-muted small mt-3">{DRAFT_NOTE}</p>
      <div className="d-flex flex-wrap justify-content-center gap-3 mt-3">
        {!useApiMode && user && (
          <button type="button" className="btn btn-outline-green" disabled={added} onClick={() => { earnBonus(currency, BONUS); setAdded(true); }}>
            {added ? 'Demo bonus added ✓' : `Add demo bonus (+${formatFee(BONUS, currency)})`}
          </button>
        )}
        <Link to="/#prizes" className="btn btn-green">Back to prizes</Link>
      </div>
    </main>
  );
}

export default Earn;
