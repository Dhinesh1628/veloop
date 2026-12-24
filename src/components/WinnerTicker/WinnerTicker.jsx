import { Trophy } from 'lucide-react';
import { maskUserId } from '../../utils/helpers';
import styles from './WinnerTicker.module.css';

function WinnerTicker({ winners, demo }) {
  return (
    <div className={styles.wrapper}>
      <div className="container d-flex align-items-center gap-3">
        <span className={styles.heading}>
          <Trophy size={16} /> {demo ? 'Demo winners' : 'Past winners'}
        </span>
        <div className={styles.window}>
          {/* the time grows with the list, so the text moves at the same speed however many winners there are */}
          <div className={styles.track} style={{ animationDuration: `${Math.max(winners.length * 7, 40)}s` }}>
            {winners.map((w, i) => (
              <span key={`a-${i}`} className={styles.item}>
                <b>{maskUserId(w.userId)}</b> won {w.prize}
                <small> · {w.giveaway}</small>
              </span>
            ))}
            {/* second copy for seamless marquee loop; hidden from assistive tech */}
            <span className={styles.duplicate} aria-hidden="true">
              {winners.map((w, i) => (
                <span key={`b-${i}`} className={styles.item}>
                  <b>{maskUserId(w.userId)}</b> won {w.prize}
                  <small> · {w.giveaway}</small>
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WinnerTicker;
