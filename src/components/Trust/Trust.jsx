import { trustPoints } from '../../data/content';
import styles from './Trust.module.css';

function Trust() {
  return (
    <section id="trust" className="section">
      <div className="container">
        <h2 className="section-heading">Fair and open.</h2>
        <p className="section-text">What you can check before you take part.</p>
        <ul className={styles.grid}>
          {trustPoints.map((point) => (
            <li key={point.title}>
              <h3>{point.title}</h3>
              <p>{point.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default Trust;
