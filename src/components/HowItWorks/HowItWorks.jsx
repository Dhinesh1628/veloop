import { Link } from 'react-router-dom';
import { ListChecks, Ticket, Trophy, UserRound } from 'lucide-react';
import styles from './HowItWorks.module.css';

const steps = [
  { icon: UserRound, title: 'Sign up or log in', text: 'You need a VELOOP Rewards account to join.' },
  { icon: ListChecks, title: 'Complete eligible activities', text: 'Earn VEs, SVEs and Tokens.', link: '/earn' },
  { icon: Ticket, title: 'Join a prize giveaway', text: 'Pick a prize and pay its entry fee from your balance.' },
  { icon: Trophy, title: 'Winners are announced', text: 'Winners are picked at random after the giveaway ends.' },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="section">
      <div className="container">
        <h2 className="section-heading">How it works</h2>
        <p className="section-text">Four steps from signing up to winning.</p>

        <ol className={styles.steps}>
          {steps.map(({ icon: Icon, title, text, link }, index) => (
            <li key={title}>
              <div className={styles.marker}><Icon size={22} aria-hidden="true" /></div>
              <div>
                <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>
                <h3>{title}</h3>
                <p>{text}</p>
                {link && <Link to={link}>See ways to earn</Link>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default HowItWorks;
