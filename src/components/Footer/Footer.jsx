import { Link } from 'react-router-dom';
import styles from './Footer.module.css';

const LINKS = [
  ['/', 'Giveaway Home'],
  ['/#rules', 'Rules'],
  ['/terms', 'Terms'],
  ['/privacy', 'Privacy'],
  ['/earn', 'Ways to earn'],
  ['/support', 'Support'],
];

function Footer() {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.top}>
          <span className={styles.logo}>
            <img src="/logo-mark.png" alt="" width="28" height="28" loading="lazy" /> VELOOP Rewards
          </span>
          <div className={styles.links}>
            {LINKS.map(([to, label]) => (
              <Link key={to} to={to}>{label}</Link>
            ))}
          </div>
        </div>
        <p className={styles.copy}>
          Have questions? <Link to="/support">Contact VELOOP Rewards support</Link>. Not sponsored by or affiliated with Apple or Amazon.
          <br />© 2026 VELOOP Rewards
        </p>
      </div>
    </footer>
  );
}

export default Footer;
