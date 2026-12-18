import { Link } from 'react-router-dom';
import styles from './Footer.module.css';

function Footer() {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.top}>
          <span className={styles.logo}>VELOOP Rewards</span>
          <div className={styles.links}>
            <Link to="/">Giveaways</Link>
            <a href="/#rules">Rules</a>
            <a href="/#how-it-works">How it works</a>
            <a href="/#faq">Support & FAQ</a>
          </div>
        </div>
        <p className={styles.copy}>© 2026 VELOOP Rewards</p>
      </div>
    </footer>
  );
}

export default Footer;
