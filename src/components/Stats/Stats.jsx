import { formatNumber } from '../../utils/helpers';
import styles from './Stats.module.css';

// Worked out from the giveaway on screen, so every figure matches the data behind it.
function Stats({ prizes }) {
  const sum = (key) => prizes.reduce((total, p) => total + (Number(p[key]) || 0), 0);
  const items = [
    { value: prizes.length, label: 'Prizes this month' },
    { value: formatNumber(sum('winnerCount')), label: 'Winners to be drawn' },
    { value: formatNumber(sum('participants')), label: 'Entries so far' },
  ];

  return (
    <div className="container">
      <dl className={styles.stats}>
        {items.map((item) => (
          <div key={item.label} className={styles.item}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default Stats;
