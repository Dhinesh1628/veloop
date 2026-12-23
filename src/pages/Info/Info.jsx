import { Link } from 'react-router-dom';
import { DRAFT_NOTE } from '../../data/content';

// Placeholders: the real legal text and contact details have to come from VELOOP.
const PAGES = {
  terms: {
    title: 'Terms',
    body: [
      ['Who runs this giveaway', 'Placeholder: VELOOP legal entity name and registered address.'],
      ['Eligibility', 'Verified VELOOP Rewards users aged 18 or above.'],
      ['Entry', 'Each prize has its own entry fee and allows one entry per account.'],
      ['Winners and claims', 'Winners are chosen at random after closing and have 7 days to claim.'],
      ['Brands', 'Not sponsored by, endorsed by or affiliated with Apple or Amazon. Product names belong to their owners.'],
    ],
  },
  privacy: {
    title: 'Privacy',
    body: [
      ['What is collected', 'Name, email, phone number, member ID, entries, a hashed device identifier and IP address.'],
      ['Claim details', 'Name, phone and address, or email, only from winners and only to deliver the prize.'],
      ['What is public', 'Masked member IDs of winners.'],
      ['Retention and requests', 'Placeholder: retention period and how to ask for deletion.'],
    ],
  },
  support: {
    title: 'Support',
    body: [
      ['Contact', 'Placeholder: VELOOP Rewards support email and response time.'],
      ['Entry problems', 'Check your entry receipts in the wallet menu and keep the date of the attempt.'],
      ['Claim problems', 'Claims close 7 days after the giveaway ends, so contact support early.'],
    ],
  },
};

function Info({ page }) {
  const { title, body } = PAGES[page];
  return (
    <main className="container section" style={{ maxWidth: 760 }}>
      <h1 className="section-heading">{title}</h1>
      <p className="section-text">{DRAFT_NOTE}</p>
      {body.map(([heading, text]) => (
        <div key={heading} className="mb-4">
          <h2 className="h5">{heading}</h2>
          <p className="text-muted">{text}</p>
        </div>
      ))}
      <p className="text-center"><Link to="/">Giveaway Home</Link></p>
    </main>
  );
}

export default Info;
