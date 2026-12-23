import { Link } from 'react-router-dom';
import Countdown from '../Countdown/Countdown';
import NotifyButton from '../NotifyButton/NotifyButton';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { useApiMode } from '../../services/api';
import { formatFee } from '../../utils/helpers';
import styles from './Hero.module.css';

const copy = {
  active: ['Your next favourite thing could be yours.', 'Complete eligible activities, earn VEs, SVEs or Tokens, and enter for a chance to win.'],
  ended: ['The winners are in.', 'Giveaway ended. The winner announcement is now available.'],
  upcoming: ['Get ready for the next reward.', 'A new giveaway is being prepared.'],
};
const STATUS = { active: 'Live', ended: 'Ended', upcoming: 'Upcoming' };

// Message and countdown on the left, the top prize on the right.
function Hero({ giveaway, prizes }) {
  const { status, nextStart, setStatus, user, joined } = useApp();
  const { reload } = useData();
  const [title, text] = copy[status];
  const words = title.split(' ');
  const accent = words.splice(-2).join(' '); // the last two words get the accent colour
  const featured = prizes[0];
  const href = `/giveaway/${featured.slug}`;

  return (
    <section className={styles.hero}>
      <div className={`container ${styles.layout}`}>
        <div>
          <p className={styles.eyebrow}>
            <span className={`${styles.pill} ${status === 'active' ? styles.live : ''}`}>{STATUS[status]}</span>
            Exclusive giveaway · {giveaway.title}
          </p>
          <h1 className={styles.title}>{words.join(' ')} <span>{accent}</span></h1>
          <p className={styles.text}>{text}</p>

          <div className={styles.actions}>
            {status === 'active' && <a href="#prizes" className="btn btn-green">Explore Prizes</a>}
            {status === 'ended' && <a href="#winners" className="btn btn-green">View winners</a>}
            {status === 'upcoming' && <NotifyButton />}
            <a href="#how-it-works" className={`btn ${styles.secondary}`}>How It Works</a>
          </div>

          {/* after results, a date is shown only once the next giveaway is scheduled */}
          {(status === 'active' || nextStart) && (
            <div className={styles.timer}>
              <p>{status === 'active' ? 'Entries close in' : 'Next giveaway starts in'}</p>
              <Countdown
                endDate={status === 'active' ? giveaway.endDate : nextStart}
                onEnd={status === 'active' ? () => setStatus('ended') : useApiMode ? reload : undefined}
              />
            </div>
          )}

          {user && user.role !== 'admin' && status === 'active' && (
            <p className={styles.entries}>
              {joined.length > 0 ? `Your entries: ${joined.length}` : 'Join the giveaway to start earning entries.'}
            </p>
          )}
        </div>

        <figure className={styles.feature}>
          <Link to={href} className={styles.stage} tabIndex={-1} aria-hidden="true">
            <img src={featured.image} alt="" fetchPriority="high" />
          </Link>
          <figcaption className={styles.caption}>
            <div>
              <span>{featured.position}</span>
              <h2>{featured.name}</h2>
              <p>
                {formatFee(featured.entryFee, featured.currency)} to enter · {featured.winnerCount}{' '}
                {featured.winnerCount === 1 ? 'winner' : 'winners'}
              </p>
            </div>
            <Link to={href} className={`btn ${styles.secondary}`} aria-label={`View giveaway: ${featured.name}`}>
              View Giveaway
            </Link>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export default Hero;
