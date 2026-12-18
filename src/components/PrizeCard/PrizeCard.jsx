import { Link } from 'react-router-dom';
import JoinBox from '../JoinBox/JoinBox';
import { formatFee, formatNumber, productImage } from '../../utils/helpers';
import { useApp } from '../../context/AppContext';
import { useApiMode } from '../../services/api';
import styles from './PrizeCard.module.css';

function PrizeCard({ prize }) {
  const { user, joined } = useApp();
  const hasJoined = Boolean(user && joined.includes(prize.id));
  const participantCount = prize.participants + (!useApiMode && hasJoined ? 1 : 0);
  const href = `/giveaway/${prize.slug}`;

  return (
    <article className={styles.card}>
      <Link to={href} className={styles.imageBox} tabIndex={-1} aria-hidden="true">
        <img src={productImage(prize.image)} alt="" loading="lazy" decoding="async" />
      </Link>

      <div className={styles.body}>
        <p className={styles.position}>{prize.position}</p>
        <h3 className={styles.name}><Link to={href}>{prize.name}</Link></h3>
        <p className={styles.meta}>
          {prize.winnerCount} {prize.winnerCount === 1 ? 'winner' : 'winners'} · {formatNumber(participantCount)} joined
        </p>

        <div className={styles.footer}>
          <div className={styles.fee}>
            <small>Entry fee</small>
            <strong>{formatFee(prize.entryFee, prize.currency)}</strong>
          </div>
          <div className={styles.action}>
            <JoinBox prize={prize} compact />
          </div>
        </div>
      </div>
    </article>
  );
}

export default PrizeCard;
