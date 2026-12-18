// Mock data for now. Will come from GET /giveaways/current once the backend is ready.

const DAY = 24 * 60 * 60 * 1000;

export const giveaway = {
  id: 'GW-2026-12',
  title: 'December Giveaway',
  status: 'active',
  startDate: new Date(Date.now() - 4 * DAY).toISOString(),
  endDate: new Date(Date.now() + 12 * DAY + 8 * 60 * 60 * 1000).toISOString(),
  participants: 8540,
};

export const prizes = [
  {
    id: 'PRIZE-001',
    slug: 'iphone-15-pro',
    position: '1st Prize',
    name: 'iPhone 15 Pro',
    description: 'iPhone 15 Pro, 128 GB, Natural Titanium. Brand new and sealed.',
    image: '/assets/giveaway/iphone-15-pro.webp',
    type: 'physical',
    winnerCount: 1,
    participants: 2340,
    entryFee: 250,
    currency: 'VE',
    highlights: ['128 GB', 'Sealed box', 'Free delivery in India'],
  },
  {
    id: 'PRIZE-002',
    slug: 'apple-watch',
    position: '2nd Prize',
    name: 'Apple Watch Series 9',
    description: 'Apple Watch Series 9, GPS, 45 mm, with Sport Band.',
    image: '/assets/giveaway/apple-watch.webp',
    type: 'physical',
    winnerCount: 3,
    participants: 1860,
    entryFee: 200,
    currency: 'VE',
    highlights: ['GPS, 45 mm', 'Sport Band', 'Free delivery in India'],
  },
  {
    id: 'PRIZE-003',
    slug: 'airpods-pro',
    position: '3rd Prize',
    name: 'AirPods Pro (2nd gen)',
    description: 'AirPods Pro 2nd generation with USB-C MagSafe case.',
    image: '/assets/giveaway/airpods-pro.webp',
    type: 'physical',
    winnerCount: 5,
    participants: 1420,
    entryFee: 500,
    currency: 'SVE',
    highlights: ['Noise cancellation', 'USB-C case', 'Free delivery in India'],
  },
  {
    id: 'PRIZE-004',
    slug: 'amazon-2000',
    position: 'Lucky Draw',
    name: '₹2,000 Amazon Gift Card',
    description: '₹2,000 Amazon Pay gift card. The code is sent to the winner by email.',
    image: '/assets/giveaway/amazon-2000.webp',
    type: 'gift_card',
    winnerCount: 10,
    participants: 980,
    entryFee: 500,
    currency: 'VE',
    highlights: ['Sent by email', 'No address needed'],
  },
  {
    id: 'PRIZE-005',
    slug: 'amazon-500',
    position: 'Lucky Draw',
    name: '₹500 Amazon Gift Card',
    description: '₹500 Amazon Pay gift card. The code is sent to the winner by email.',
    image: '/assets/giveaway/amazon-500.webp',
    type: 'gift_card',
    winnerCount: 20,
    participants: 1210,
    entryFee: 300,
    currency: 'VE',
    highlights: ['Sent by email', 'No address needed'],
  },
  {
    id: 'PRIZE-006',
    slug: 'voucher-20',
    position: 'Lucky Draw',
    name: '₹20 Voucher',
    description: '₹20 shopping voucher code, sent by email.',
    image: '/assets/giveaway/amazon-20.webp',
    type: 'digital',
    winnerCount: 50,
    participants: 3120,
    entryFee: 2000,
    currency: 'TOKEN',
    highlights: ['Sent by email', '50 winners'],
  },
];

// sample numbers, not real stats
export const stats = {
  totalGiveaways: 24,
  totalParticipants: 8500,
  prizesWon: 1200,
};

export const recentWinners = [
  { userId: 'VE10482', prize: 'iPhone 15 Pro', giveaway: 'November Giveaway' },
  { userId: 'VE20931', prize: 'Apple Watch Series 9', giveaway: 'November Giveaway' },
  { userId: 'VE33027', prize: 'AirPods Pro', giveaway: 'November Giveaway' },
  { userId: 'VE41192', prize: '₹2,000 Amazon Gift Card', giveaway: 'November Giveaway' },
  { userId: 'VE18821', prize: 'iPhone 15 Pro', giveaway: 'October Giveaway' },
  { userId: 'VE27742', prize: 'Apple Watch Series 9', giveaway: 'October Giveaway' },
  { userId: 'VE49092', prize: '₹500 Amazon Gift Card', giveaway: 'October Giveaway' },
];

export const faqs = [
  {
    question: 'How do I participate?',
    answer: 'Log in, open a prize and join using the VEs, SVEs or Tokens shown as the entry fee for that prize.',
  },
  {
    question: 'How are winners selected?',
    answer: 'Winners are picked at random from everyone who joined, after the giveaway ends.',
  },
  {
    question: 'When are winners announced?',
    answer: 'On this page, after the countdown ends.',
  },
  {
    question: 'What happens if I win?',
    answer: 'You will get a claim form here. Physical prizes need a delivery address, gift cards only need an email.',
  },
  {
    question: 'How do I claim my prize?',
    answer: 'Log in after the results. If you won, a claim button appears. You have 7 days.',
  },
  {
    question: 'What happens after the giveaway ends?',
    answer: 'Winners are selected and listed here, then the next giveaway is announced.',
  },
  {
    question: 'Can I participate in multiple giveaways?',
    answer: 'Yes, you can enter each new giveaway. Within one giveaway you get one entry, for one prize.',
  },
];

export const demoUser = {
  id: 'VE10025',
  name: 'Demo User',
  balances: { VE: 850, SVE: 1200, TOKEN: 1500 },
};

// Winners of the current giveaway. Only shown after it ends.
// The count for each prize matches its winnerCount.
function makeIds(start, count) {
  return Array.from({ length: count }, (_, i) => 'VE' + (start + i * 137));
}

export const currentWinners = {
  'PRIZE-001': ['VE48217'],
  'PRIZE-002': ['VE10025', 'VE33981', 'VE72264'],
  'PRIZE-003': makeIds(21043, 5),
  'PRIZE-004': makeIds(35118, 10),
  'PRIZE-005': makeIds(52209, 20),
  'PRIZE-006': makeIds(61307, 50),
};

export const previousWinners = [
  { userId: 'VE10482', prize: 'iPhone 15 Pro', giveaway: 'November Giveaway', date: '20 Nov 2026' },
  { userId: 'VE20931', prize: 'Apple Watch Series 9', giveaway: 'November Giveaway', date: '20 Nov 2026' },
  { userId: 'VE33027', prize: 'AirPods Pro', giveaway: 'November Giveaway', date: '20 Nov 2026' },
  { userId: 'VE41192', prize: '₹2,000 Amazon Gift Card', giveaway: 'November Giveaway', date: '20 Nov 2026' },
  { userId: 'VE18821', prize: 'iPhone 15 Pro', giveaway: 'October Giveaway', date: '18 Oct 2026' },
  { userId: 'VE27742', prize: 'Apple Watch Series 9', giveaway: 'October Giveaway', date: '18 Oct 2026' },
  { userId: 'VE49092', prize: '₹500 Amazon Gift Card', giveaway: 'October Giveaway', date: '18 Oct 2026' },
];

export const rules = [
  { title: 'Eligibility', text: 'Verified VELOOP Rewards users aged 18 or above.' },
  { title: 'Entry', text: 'Each prize has its own entry fee. You can join a prize once per giveaway.' },
  { title: 'Winner selection', text: 'Winners are picked at random after the giveaway ends.' },
  { title: 'Claim period', text: 'Winners have 7 days to submit their claim details.' },
  { title: 'Disqualification', text: 'Fake or multiple accounts and other abuse can lead to disqualification.' },
  { title: 'Refunds (draft)', text: 'Policy not finalised. Placeholder: entry fees are not refunded unless a giveaway is cancelled.' },
  { title: 'Fraud and abuse', text: 'Automated checks can block rapid entries from several accounts on one device or network.' },
];
