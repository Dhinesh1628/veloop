import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import styles from './Rules.module.css';

// Headings for the policy text. The wording of each rule is shown unchanged.
const GROUPS = [
  ['Participation and eligibility', ['Eligibility']],
  ['Entry rules', ['Entry', 'When you are charged']],
  ['Winner selection', ['Winner selection', 'Announcement']],
  ['Claim period', ['Claim period']],
  ['Disqualification', ['Disqualification']],
  ['Refund policy (draft)', ['Refunds (draft)']],
  ['Fraud and abuse', ['Fraud and abuse']],
];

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

  const all = [announcement, charging, ...rules];
  const grouped = GROUPS.map(([name, titles]) => [name, titles.map((t) => all.find((r) => r.title === t)).filter(Boolean)]);
  const listed = GROUPS.flatMap(([, titles]) => titles);
  // a rule added later still appears, under its own title
  const extra = all.filter((r) => !listed.includes(r.title)).map((r) => [r.title, [r]]);

  return (
    <section id="rules" className="section">
      <div className="container split">
        <div>
          <h2 className="section-heading">Fair play and terms</h2>
          <p className="section-text">What you should know before you spend a single VE.</p>
          <a href="#winners" className={styles.link}>See current and previous winners</a>
        </div>
        <div className={styles.list}>
          {[...grouped, ...extra].filter(([, items]) => items.length).map(([name, items], i) => (
            <details key={name} open={i === 0}>
              <summary>{name}</summary>
              <dl>
                {items.map((rule) => (
                  <div key={rule.title}>
                    {items.length > 1 && <dt>{rule.title}</dt>}
                    <dd>{rule.text}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Rules;
