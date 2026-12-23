import { Link } from 'react-router-dom';
import { CardAction } from '../JoinBox/JoinBox';
import { formatFee, formatNumber, timeLeft } from '../../utils/helpers';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { useApiMode } from '../../services/api';
import styles from './PrizeCard.module.css';

function PrizeCard({ prize }) {
  const { user, joined, status } = useApp();
  const { giveaway } = useData();
  const hasJoined = Boolean(user && joined.includes(prize.id));
  const entries = prize.participants + (!useApiMode && hasJoined ? 1 : 0);
  const href = `/giveaway/${prize.slug}`;

  return (
    <article className={styles.card}>
      <Link to={href} className={styles.imageBox} tabIndex={-1} aria-hidden="true">
        <img src={prize.image} alt="" loading="lazy" decoding="async" />
      </Link>

      <div className={styles.body}>
        <p className={styles.position}>
          {prize.position}
          <span className={styles[status]}>{status === 'active' ? 'Live' : status === 'ended' ? 'Ended' : 'Upcoming'}</span>
        </p>
        <h3 className={styles.name}><Link to={href}>{prize.name}</Link></h3>
        <p className={styles.description}>{prize.description}</p>
        <p className={styles.meta}>
          {prize.winnerCount} {prize.winnerCount === 1 ? 'winner' : 'winners'} among {formatNumber(entries)} entries
          {status === 'active' && ` · ${timeLeft(giveaway.endDate)}`}
        </p>

        <div className={styles.footer}>
          <div className={styles.fee}>
            <span>Entry fee</span> <strong>{formatFee(prize.entryFee, prize.currency)}</strong>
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
