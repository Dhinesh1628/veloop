import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import Countdown from '../../components/Countdown/Countdown';
import { useData } from '../../context/DataContext';
import { useApiMode } from '../../services/api';
import { formatFee, formatNumber, productImage } from '../../utils/helpers';
import JoinBox from '../../components/JoinBox/JoinBox';
import { useApp } from '../../context/AppContext';
import styles from './GiveawayDetail.module.css';

const prizeTypeLabels = {
  physical: 'Physical prize, delivered to your address',
  gift_card: 'Gift card, sent by email',
  digital: 'Digital voucher, sent by email',
};

function GiveawayDetail() {
  const { slug } = useParams();
  const { status, nextStart, setStatus, user, joined } = useApp();
  const { giveaway, prizes, rules } = useData();
  const prize = prizes.find((p) => p.slug === slug);

  if (!prize) {
    return (
      <main className="container section text-center">
        <h1>Giveaway not found</h1>
        <p className="text-muted">This prize doesn't exist or is no longer available.</p>
        <Link to="/" className="btn btn-green">Back to giveaways</Link>
      </main>
    );
  }

  const fee = formatFee(prize.entryFee, prize.currency);
  // in API mode the server count already includes this user
  const participantCount = prize.participants + (!useApiMode && user && joined.includes(prize.id) ? 1 : 0);

  return (
    <main className="container py-4 mb-5">
      <Link to="/" className={styles.back}>
        <ArrowLeft size={16} /> All prizes
      </Link>

      <div className="row g-4 mt-1">
        <div className="col-md-6">
          <div className={styles.imageBox}>
            <span className={styles.position}>{prize.position}</span>
            <img src={productImage(prize.image)} alt={prize.name} />
          </div>
        </div>

        <div className="col-md-6">
          <p className={styles.giveawayName}>{giveaway.title}</p>
          <h1 className={styles.title}>{prize.name}</h1>
          <p className={styles.description}>{prize.description}</p>

          <table className={styles.details}>
            <tbody>
              <tr>
                <td>Winners</td>
                <td>{prize.winnerCount}</td>
              </tr>
              <tr>
                <td>Joined so far</td>
                <td>{formatNumber(participantCount)}</td>
              </tr>
              <tr>
                <td>Prize type</td>
                <td>{prizeTypeLabels[prize.type] || 'Giveaway prize'}</td>
              </tr>
              <tr>
                <td>Entry fee</td>
                <td className={styles.fee}>{fee}</td>
              </tr>
            </tbody>
          </table>

          {status === 'active' && (
            <>
              <p className={styles.endsLabel}>Ends in</p>
              <Countdown endDate={giveaway.endDate} onEnd={() => setStatus('ended')} />
            </>
          )}
          {status === 'upcoming' && (
            <>
              <p className={styles.endsLabel}>Starts in</p>
              <Countdown endDate={nextStart} />
            </>
          )}

          <JoinBox key={prize.id} prize={prize} />
          <p className={styles.small}>You can join this prize once per giveaway.</p>

          {Array.isArray(prize.highlights) && prize.highlights.length > 0 && (
            <>
              <h2 className={styles.subheading}>What you get</h2>
              <ul className={styles.highlights}>
                {prize.highlights.map((item) => (
                  <li key={item}>
                    <Check size={16} /> {item}
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className={styles.subheading}>Terms</h2>
          {rules.map((rule) => (
            <p key={rule.title} className={styles.small}>
              <strong>{rule.title}:</strong> {rule.text}
            </p>
          ))}
        </div>
      </div>
    </main>
  );
}

export default GiveawayDetail;
