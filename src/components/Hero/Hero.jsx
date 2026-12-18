import { Link } from 'react-router-dom';
import Countdown from '../Countdown/Countdown';
import JoinBox from '../JoinBox/JoinBox';
import { formatFee, formatNumber, productImage } from '../../utils/helpers';
import { useApp } from '../../context/AppContext';
import { useApiMode } from '../../services/api';
import styles from './Hero.module.css';

// One full product showcase: name, a line about entry, two actions, then the product large.
function Tile({ prize, variant, tagline }) {
  const { user, joined } = useApp();
  const hasJoined = Boolean(user && joined.includes(prize.id));
  const participants = prize.participants + (!useApiMode && hasJoined ? 1 : 0);
  const Heading = variant === 'lead' ? 'h1' : 'h2';

  return (
    <article className={`${styles.tile} ${styles[variant]}`}>
      <p className={styles.eyebrow}>{prize.position}</p>
      <Heading className={styles.name}>{prize.name}</Heading>
      {tagline && <p className={styles.tagline}>{tagline}</p>}
      <p className={styles.facts}>
        {formatFee(prize.entryFee, prize.currency)} to enter · {prize.winnerCount}{' '}
        {prize.winnerCount === 1 ? 'winner' : 'winners'} · {formatNumber(participants)} joined
      </p>
      <div className={styles.actions}>
        <div className={styles.join}><JoinBox prize={prize} compact /></div>
        <Link to={`/giveaway/${prize.slug}`} className="btn btn-outline-green">Learn more</Link>
      </div>
      <div className={styles.media}>
        <img src={productImage(prize.image)} alt={prize.name} loading={variant === 'lead' ? 'eager' : 'lazy'} />
      </div>
    </article>
  );
}

const TONES = ['wide', 'half', 'halfDark'];

function Hero({ giveaway, prizes }) {
  const { status, nextStart, setStatus } = useApp();
  const [lead, second, ...rest] = prizes;

  return (
    <div className={styles.hero}>
      <div className={styles.ribbon}>
        {status === 'active' && (
          <>
            <span>{giveaway.title} is live. Entries close in</span>
            <Countdown inline endDate={giveaway.endDate} onEnd={() => setStatus('ended')} />
          </>
        )}
        {status === 'upcoming' && (
          <>
            <span>The next draw opens in</span>
            <Countdown inline endDate={nextStart} />
          </>
        )}
        {status === 'ended' && (
          <>
            <span>{giveaway.title} has ended. The winners are in.</span>
            <a href="#winners">View winners</a>
          </>
        )}
      </div>

      <Tile prize={lead} variant="lead" tagline="Your next favourite thing could be yours." />
      {second && <Tile prize={second} variant={TONES[0]} />}
      {rest.length > 1 && (
        <div className={styles.pair}>
          <Tile prize={rest[0]} variant={TONES[1]} />
          <Tile prize={rest[1]} variant={TONES[2]} />
        </div>
      )}
    </div>
  );
}

export default Hero;
