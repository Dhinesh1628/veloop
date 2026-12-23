import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import Countdown from '../../components/Countdown/Countdown';
import JoinBox from '../../components/JoinBox/JoinBox';
import ShareButton from '../../components/ShareButton/ShareButton';
import { useData } from '../../context/DataContext';
import { useApp } from '../../context/AppContext';
import { useApiMode } from '../../services/api';
import { formatFee, formatNumber } from '../../utils/helpers';
import { CLAIM_DAYS, DRAFT_NOTE, detailSteps, termsFor } from '../../data/content';
import styles from './GiveawayDetail.module.css';

const prizeTypeLabels = {
  physical: 'Physical prize, delivered to your address',
  gift_card: 'Gift card, sent by email',
  digital: 'Digital voucher, sent by email',
};

const STATUS_LABEL = { active: 'Giveaway live', ended: 'Giveaway ended', upcoming: 'Upcoming' };

function GiveawayDetail() {
  const { slug } = useParams();
  const { status, nextStart, setStatus, user, joined } = useApp();
  const { giveaway, prizes } = useData();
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
  const entries = prize.participants + (!useApiMode && user && joined.includes(prize.id) ? 1 : 0);
  const odds = entries < prize.winnerCount ? 'Fewer entries than winners so far' : `About 1 in ${formatNumber(Math.ceil(entries / prize.winnerCount))}, changes as people join`;
  const facts = [
    ['Winners', prize.winnerCount],
    ['Entries so far', formatNumber(entries)],
    ...(status === 'active' ? [['Chance per entry', odds]] : []),
    ['Prize type', prizeTypeLabels[prize.type] || 'Giveaway prize'],
  ];

  return (
    <main className="container py-4 mb-5">
      <Link to="/" className={styles.back}>
        <ArrowLeft size={16} /> Giveaway Home
      </Link>

      {status === 'active' && !(user && (joined.length > 0 || user.role === 'admin')) && (
        <div className={styles.stickyCta} data-sticky-cta>
          <span>Entry fee <strong>{fee}</strong></span>
          <button type="button" className="btn btn-green" onClick={() => document.getElementById('join').scrollIntoView({ block: 'center' })}>
            Review and join
          </button>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.media}>
          <div className={styles.imageBox}>
            <span className={styles.position}>{prize.position}</span>
            <img src={prize.image} alt={prize.name} />
          </div>
          <p className={styles.small}>Image is for illustration. The colour and model shown may differ.</p>
        </div>

        <div className={styles.panel}>
          <p className={styles.giveawayName}>Exclusive giveaway · {STATUS_LABEL[status]}</p>
          <h1 className={styles.title}>Win {prize.name}</h1>
          <p className={styles.description}>{prize.description}</p>
          <ShareButton title={`Win ${prize.name} | VELOOP Rewards`} />

          {status !== 'ended' && (
            <>
              <p className={styles.endsLabel}>{status === 'active' ? 'Ends in' : 'Starts in'}</p>
              <Countdown
                endDate={status === 'active' ? giveaway.endDate : nextStart}
                onEnd={status === 'active' ? () => setStatus('ended') : undefined}
              />
            </>
          )}

          <table className={styles.details}>
            <tbody>
              {facts.map(([label, value]) => (
                <tr key={label}><td>{label}</td><td>{value}</td></tr>
              ))}
            </tbody>
          </table>

          <div id="join">
            <JoinBox key={prize.id} prize={prize} />
          </div>
        </div>

        <div className={styles.content}>
          <section className={styles.block} aria-labelledby="how-this">
            <h2 id="how-this">How this giveaway works</h2>
            <ol className={styles.timeline}>
              {detailSteps.map((step, i) => (
                <li key={step}><span>{String(i + 1).padStart(2, '0')}</span>{step}</li>
              ))}
            </ol>
          </section>

          <section className={styles.block} aria-labelledby="about-prize">
            <h2 id="about-prize">About the prize</h2>
            <p>{prize.description}</p>
            <p>
              {prize.winnerCount} {prize.winnerCount === 1 ? 'winner' : 'winners'}.{' '}
              {prize.type === 'physical'
                ? 'Delivered to the address the winner submits.'
                : 'Sent to the email address the winner submits.'}
            </p>
            {prize.highlights?.length > 0 && (
              <ul className={styles.highlights}>
                {prize.highlights.map((item) => (
                  <li key={item}><Check size={16} /> {item}</li>
                ))}
              </ul>
            )}
          </section>

          <section id="terms" className={styles.block} aria-labelledby="terms-title">
            <h2 id="terms-title">Terms & Conditions</h2>
            <p className={styles.small}>{DRAFT_NOTE}</p>
            <dl className={styles.terms}>
              {termsFor(prize, giveaway, fee).map(([term, text]) => (
                <div key={term}><dt>{term}</dt><dd>{text}</dd></div>
              ))}
            </dl>
          </section>

          <details className={`${styles.block} ${styles.info}`}>
            <summary>Important information</summary>
            <p>Please review the giveaway rules and participation requirements carefully before joining.</p>
            <ul>
              <li>Entry: {fee}, one entry per account per giveaway.</li>
              <li>Winners: {prize.winnerCount}, chosen at random after closing.</li>
              <li>Claim within {CLAIM_DAYS} days with the requested details.</li>
              <li>Accounts must be verified. Multiple or fake accounts are blocked.</li>
              <li>VELOOP platform rules apply. This giveaway is not sponsored by or affiliated with Apple or Amazon.</li>
            </ul>
          </details>
        </div>
      </div>
    </main>
  );
}

export default GiveawayDetail;
