// Page copy. Anything VELOOP has not confirmed is marked as draft where it is shown.
export const DRAFT_NOTE = 'Draft wording for this demo. VELOOP must confirm it before launch.';
export const CLAIM_DAYS = 7;

export const earnActivities = [
  { title: 'Daily check-in', text: 'Open VELOOP once a day to build a streak.', reward: 'VEs' },
  { title: 'Complete tasks', text: 'Finish eligible tasks listed in your account.', reward: 'SVEs' },
  { title: 'Refer a friend', text: 'Counts after your friend verifies their account.', reward: 'VEs' },
  { title: 'Seasonal challenges', text: 'Limited-time activities during a giveaway.', reward: 'Tokens' },
];

export const detailSteps = [
  'Review the giveaway',
  'Check your eligibility',
  'Pay the entry amount',
  'Your entry is recorded',
  'Wait until the giveaway ends',
  'Winners are selected',
  'Winners claim their prize',
];

export const trustPoints = [
  { title: 'Clear rules', text: 'Entry fee, winner count and dates are shown before you pay anything.' },
  { title: 'Privacy by default', text: 'Winner IDs are masked. Claim details are never shown publicly.' },
  { title: 'One entry per account', text: 'One entry per account in each giveaway. You are never charged twice.' },
  { title: 'Transparent winner selection', text: 'After closing, the server picks winners at random from recorded entries. Blocked accounts are left out.' },
];

export function termsFor(prize, giveaway, fee) {
  const date = (value) => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  return [
    ['Eligibility', 'Verified VELOOP Rewards users aged 18 or above.'],
    ['Entry requirement', `${fee}, taken from your balance when you confirm.`],
    ['Participation', 'One entry per account per giveaway, for one prize. No extra entries and no re-entry.'],
    ['Giveaway duration', `${date(giveaway.startDate)} to ${date(giveaway.endDate)}.`],
    ['Winner selection', `${prize.winnerCount} chosen at random from all entries after closing.`],
    ['Winner announcement', 'On this website after the giveaway ends.'],
    ['Prize claim', prize.type === 'physical' ? 'Winners submit a delivery address.' : 'Winners submit an email address.'],
    ['Claim deadline', `${CLAIM_DAYS} days after the giveaway ends.`],
    ['Disqualification', 'Fraudulent, abusive, duplicate-account or rule-breaking activity may disqualify an entry.'],
    ['Refunds', 'Policy not finalised. Placeholder: entry fees are not refunded unless a giveaway is cancelled.'],
  ];
}
