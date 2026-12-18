import { Link } from 'react-router-dom';
import Countdown from '../Countdown/Countdown';
import NotifyButton from '../NotifyButton/NotifyButton';
import { useApp } from '../../context/AppContext';
import { useApiMode } from '../../services/api';
import styles from './Hero.module.css';

const copy = {
  active: ['Your next favourite thing could be yours.', 'Complete eligible activities, earn VEs, SVEs or Tokens, and enter for a chance to win.'],
  ended: ['The winners are in.', 'Giveaway ended. The winner announcement is now available.'],
  upcoming: ['Get ready for the next reward.', 'A new giveaway is being prepared.'],
};

// One banner that fits the first screen: message, actions, countdown and the prize line-up.
function Hero({ giveaway, prizes }) {
  const { status, nextStart, setStatus, user, joined } = useApp();
  const [title, text] = copy[status];
  const lineup = prizes.slice(0, 4);

  function tilt(e) {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
    e.currentTarget.style.setProperty('--y', ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
  }

  return (
    <section className={styles.hero} onPointerMove={tilt}>
      <img className={`${styles.deco} ${styles.decoLeft}`} src="/assets/giveaway/gift-box.webp" alt="" />
      <img className={`${styles.deco} ${styles.decoRight}`} src="/assets/giveaway/ticket.webp" alt="" />

      <p className={styles.eyebrow}>
        Exclusive giveaway · {giveaway.title} · {status === 'active' ? 'Live' : status === 'ended' ? 'Ended' : 'Upcoming'}
      </p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.text}>{text}</p>

      <div className={styles.actions}>
        {status === 'active' && <a href="#prizes" className="btn btn-green">Explore rewards</a>}
        {status === 'ended' && <a href="#winners" className="btn btn-green">View winners</a>}
        {status === 'upcoming' && <NotifyButton />}
        <a href="#how-it-works" className="btn btn-outline-green">How it works</a>
      </div>

      {/* the server doesn't schedule the next giveaway yet, so API mode shows no date after results */}
      {!(status === 'ended' && useApiMode) && (
        <div className={styles.timer}>
          <span>{status === 'active' ? 'Entries close in' : 'Next giveaway starts in'}</span>
          <Countdown
            inline
            endDate={status === 'active' ? giveaway.endDate : nextStart}
            onEnd={status === 'active' ? () => setStatus('ended') : undefined}
          />
        </div>
      )}

      {user && user.role !== 'admin' && status === 'active' && (
        <p className={styles.entries}>
          {joined.length > 0 ? `Your entries: ${joined.length}` : 'Join the giveaway to start earning entries.'}
        </p>
      )}

      <ul className={styles.lineup} aria-label="Prizes you can win">
        {lineup.map((prize, i) => (
          <li key={prize.id} style={{ '--depth': i % 2 ? 1 : 2 }}>
            <Link to={`/giveaway/${prize.slug}`} aria-label={prize.name}>
              <img src={prize.image} alt="" />
            </Link>
            <span aria-hidden="true">{prize.name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Hero;
