import { Link } from 'react-router-dom';
import { CardAction } from '../JoinBox/JoinBox';
import { formatFee, formatNumber, timeLeft } from '../../utils/helpers';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { useApiMode } from '../../services/api';
import styles from './PrizeCard.module.css';

const STATUS = { active: 'Live', ended: 'Ended', upcoming: 'Upcoming' };

function PrizeCard({ prize }) {
  const { user, joined, status } = useApp();
  const { giveaway } = useData();
  const hasJoined = Boolean(user && joined.includes(prize.id));
  const entries = prize.participants + (!useApiMode && hasJoined ? 1 : 0);
  const href = `/giveaway/${prize.slug}`;
  const closes = status === 'active' ? timeLeft(giveaway.endDate).replace(' left', '') : status === 'ended' ? 'Closed' : 'Not open';

  return (
    <article className={`${styles.card} ${styles[status]}`}>
      <Link to={href} className={styles.stage} tabIndex={-1} aria-hidden="true">
        <img src={prize.image} alt="" loading="lazy" decoding="async" />
        <span className={styles.badge}>{STATUS[status]}</span>
      </Link>

      <div className={styles.body}>
        <p className={styles.position}>{prize.position}</p>
        <h3 className={styles.name}><Link to={href}>{prize.name}</Link></h3>
        <p className={styles.description}>{prize.description}</p>

        <dl className={styles.meta}>
          <div><dt>{prize.winnerCount === 1 ? 'Winner' : 'Winners'}</dt><dd>{prize.winnerCount}</dd></div>
          <div><dt>Entries</dt><dd>{formatNumber(entries)}</dd></div>
          <div><dt>{status === 'active' ? 'Closes in' : 'Status'}</dt><dd>{closes}</dd></div>
        </dl>

        <div className={styles.footer}>
          <div className={styles.fee}>
            <span>Entry fee</span>
            <strong>{formatFee(prize.entryFee, prize.currency)}</strong>
          </div>
          <div className={styles.action}>
            <CardAction prize={prize} />
          </div>
        </div>
      </div>
    </article>
  );
}

export default PrizeCard;
