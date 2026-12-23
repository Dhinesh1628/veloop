import { formatNumber, timeLeft } from '../../utils/helpers';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { useApiMode } from '../../services/api';
import styles from './Stats.module.css';

function Stats({ prizes }) {
  const { status } = useApp();
  const { giveaway, stats } = useData();
  const winners = prizes.reduce((sum, p) => sum + p.winnerCount, 0);
  const entries = prizes.reduce((sum, p) => sum + p.participants, 0);
  const ends = ['Giveaway ends in', status === 'active' ? timeLeft(giveaway.endDate) : status === 'ended' ? 'Ended' : 'Opens soon'];

  // the server has no lifetime totals, so API mode shows only what it really knows
  const items = useApiMode
    ? [['Prizes this giveaway', prizes.length], ['Winners to be drawn', winners], ['Entries so far', formatNumber(entries)], ends]
    : [['Total giveaways', stats.totalGiveaways], ['Total participants', `${formatNumber(stats.totalParticipants)}+`], ['Prizes won', `${formatNumber(stats.prizesWon)}+`], ends];

  return (
    <section className={styles.band} aria-label="Giveaway statistics">
      <div className="container">
      <dl className={styles.grid}>
        {items.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {!useApiMode && <p className={styles.note}>Sample figures for development, not real VELOOP statistics.</p>}
      </div>
    </section>
  );
}

export default Stats;
