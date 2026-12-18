import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import styles from './Rules.module.css';

function Rules() {
  const { status } = useApp();
  const { rules, giveaway } = useData();
  const closes = new Date(giveaway.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const announcement = {
    title: 'Announcement',
    text:
      status === 'ended'
        ? 'This giveaway has closed and its winners are listed above.'
        : `Winners are published on this page after entries close on ${closes}.`,
  };
  const charging = {
    title: 'When you are charged',
    text: 'The entry fee leaves your balance only when you confirm an entry. Every deduction is listed under Entry receipts.',
  };

  return (
    <section id="rules" className={`section ${styles.rules}`}>
      <div className="container">
        <h2 className="section-heading">Fair play and terms</h2>
        <p className="section-text">What you should know before you spend a single VE.</p>
        <dl className={styles.list}>
          {[announcement, charging, ...rules].map((rule) => (
            <div key={rule.title}>
              <dt>{rule.title}</dt>
              <dd>{rule.text}</dd>
            </div>
          ))}
        </dl>
        <a href="#winners" className={styles.link}>See current and previous winners</a>
      </div>
    </section>
  );
}

export default Rules;
