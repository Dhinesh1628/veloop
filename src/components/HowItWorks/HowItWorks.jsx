import { Link } from 'react-router-dom';
import styles from './HowItWorks.module.css';

const steps = [
  { title: 'Sign up or log in', text: 'You need a VELOOP Rewards account to join.' },
  { title: 'Complete tasks', text: 'Earn VEs, SVEs and Tokens from eligible activities.', link: '/earn' },
  { title: 'Join a prize', text: 'Pick a prize and pay its entry fee from your balance.' },
  { title: 'Winners announced', text: 'Winners are picked at random after the giveaway ends.' },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="section">
      <div className="container">
        <h2 className="section-heading">How it works</h2>
        <p className="section-text">Four steps from signing up to winning.</p>

        <div className="row g-3">
          {steps.map((step, index) => (
            <div key={step.title} className="col-sm-6 col-lg-3">
              <div className={styles.step}>
                <span className={styles.number}>{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                {step.link && <Link to={step.link}>See ways to earn</Link>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default HowItWorks;
