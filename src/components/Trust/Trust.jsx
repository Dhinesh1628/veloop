import { Lock, ScrollText, Shuffle, UserCheck } from 'lucide-react';
import { trustPoints } from '../../data/content';
import styles from './Trust.module.css';

const ICONS = [ScrollText, Lock, UserCheck, Shuffle];

function Trust() {
  return (
    <section id="trust" className={`section ${styles.trust}`}>
      <div className="container split">
        <div>
          <h2 className="section-heading">Fair and open.</h2>
          <p className="section-text">Understand the rules and how winners are chosen before you enter.</p>
        </div>
        <ul className={styles.grid}>
          {trustPoints.map((point, i) => {
            const Icon = ICONS[i];
            return (
              <li key={point.title}>
                <Icon size={24} aria-hidden="true" />
                <h3>{point.title}</h3>
                <p>{point.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default Trust;
