import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Hero from '../../components/Hero/Hero';
import Stats from '../../components/Stats/Stats';
import WinnerTicker from '../../components/WinnerTicker/WinnerTicker';
import PrizeCard from '../../components/PrizeCard/PrizeCard';
import HowItWorks from '../../components/HowItWorks/HowItWorks';
import Faq from '../../components/Faq/Faq';
import { useData } from '../../context/DataContext';
import Winners from '../../components/Winners/Winners';
import ClaimForm from '../../components/ClaimForm/ClaimForm';
import Rules from '../../components/Rules/Rules';
import Trust from '../../components/Trust/Trust';
import { useApp } from '../../context/AppContext';
import { useApiMode } from '../../services/api';
import styles from './Giveaway.module.css';

const CURRENCIES = [
  { id: 'ALL', label: 'All' },
  { id: 'VE', label: 'VEs' },
  { id: 'SVE', label: 'SVEs' },
  { id: 'TOKEN', label: 'Tokens' },
];

const CATEGORIES = [
  { id: 'ALL', label: 'Everything' },
  { id: 'physical', label: 'Devices' },
  { id: 'gift_card', label: 'Gift cards' },
  { id: 'digital', label: 'Vouchers' },
];

const SORTS = {
  'fee-asc': (a, b) => a.entryFee - b.entryFee,
  'winners-desc': (a, b) => b.winnerCount - a.winnerCount,
  popular: (a, b) => b.participants - a.participants,
};

function Giveaway() {
  const { user, joined, status } = useApp();
  const { giveaway, prizes, previousWinners, faqs } = useData();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState('ALL');
  const [currency, setCurrency] = useState('ALL');
  const [affordable, setAffordable] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const onlyJoined = Boolean(user) && params.get('filter') === 'joined';

  const setOnlyJoined = (on) => setParams(on ? { filter: 'joined' } : {}, { replace: true, preventScrollReset: true });

  useEffect(() => {
    if (!user) setAffordable(false);
  }, [user]);

  const visiblePrizes = useMemo(() => {
    const filtered = prizes.filter((prize) => {
      const isJoined = Boolean(user && joined.includes(prize.id));
      if (onlyJoined && !isJoined) return false;
      if (category !== 'ALL' && prize.type !== category) return false;
      if (currency !== 'ALL' && prize.currency !== currency) return false;
      // entries already made stay visible, so a card does not vanish the moment you join it
      if (affordable && user && !isJoined && user.balances[prize.currency] < prize.entryFee) return false;
      return true;
    });
    return SORTS[sortBy] ? [...filtered].sort(SORTS[sortBy]) : filtered;
  }, [prizes, category, currency, affordable, onlyJoined, sortBy, user, joined]);

  const categories = CATEGORIES.filter((c) => c.id === 'ALL' || prizes.some((p) => p.type === c.id));

  function clearFilters() {
    setCategory('ALL');
    setCurrency('ALL');
    setAffordable(false);
    setOnlyJoined(false);
  }

  return (
    <main>
      {prizes.length > 0 ? (
        <Hero giveaway={giveaway} prizes={prizes} />
      ) : (
        <p className="container section text-center">No current giveaway. The next one is being prepared.</p>
      )}
      <ClaimForm />
      <Stats prizes={prizes} />
      {previousWinners?.length > 0 && <WinnerTicker winners={previousWinners} demo={!useApiMode} />}

      <section id="prizes" className={`section ${styles.prizesSection}`}>
        <div className="container">
          <div className={styles.head}>
            <h2 className="section-heading">Explore all prizes.</h2>
            <p className="section-text">Each prize has its own draw, entry fee and number of winners.</p>
          </div>

          <div className={styles.tabs} role="group" aria-label="Filter prizes by category">
            {categories.map((c) => (
              <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                {c.label}
                <span>{c.id === 'ALL' ? prizes.length : prizes.filter((p) => p.type === c.id).length}</span>
              </button>
            ))}
          </div>

          <div className={styles.controls}>
            <div className={styles.filters}>
              <div className={styles.segmented} role="group" aria-label="Filter prizes by currency">
                {CURRENCIES.map((c) => (
                  <button key={c.id} type="button" aria-pressed={currency === c.id} onClick={() => setCurrency(c.id)}>
                    {c.label}
                  </button>
                ))}
              </div>
              {user && user.role !== 'admin' && (
                <>
                  <button type="button" className={styles.chip} aria-pressed={onlyJoined} onClick={() => setOnlyJoined(!onlyJoined)}>
                    Joined ({joined.length})
                  </button>
                  {status === 'active' && (
                    <button type="button" className={styles.chip} aria-pressed={affordable} onClick={() => setAffordable(!affordable)}>
                      I can enter
                    </button>
                  )}
                </>
              )}
            </div>

            <div className={styles.sortWrap}>
              <span className={styles.countText} role="status">
                {visiblePrizes.length} of {prizes.length}
              </span>
              <select className={styles.sortSelect} value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort prizes">
                <option value="default">Sort: Featured</option>
                <option value="fee-asc">Lowest fee</option>
                <option value="winners-desc">Most winners</option>
                <option value="popular">Most joined</option>
              </select>
            </div>
          </div>

          {visiblePrizes.length === 0 ? (
            <div className={styles.empty}>
              <h3>{onlyJoined && joined.length === 0 ? "You haven't joined a prize yet" : 'No prizes match these filters'}</h3>
              <p>{onlyJoined && joined.length === 0 ? 'Join the giveaway to start earning entries.' : 'Try a different category or currency.'}</p>
              <button type="button" className="btn btn-outline-green btn-sm" onClick={clearFilters}>
                Show all prizes
              </button>
            </div>
          ) : (
            <div className={styles.grid}>
              {visiblePrizes.map((prize) => (
                <PrizeCard key={prize.id} prize={prize} />
              ))}
            </div>
          )}
        </div>
      </section>

      <HowItWorks />
      <Winners />
      <Trust />
      <Rules />
      <Faq faqs={faqs} />
      <section className={styles.closing}>
        <div className={`container ${styles.closingInner}`}>
          <div>
            <h2>Ready to take part?</h2>
            <p>Pick a reward, check its entry fee, and join before the countdown ends.</p>
          </div>
          <a href="#prizes" className="btn btn-green">Explore Prizes</a>
        </div>
      </section>
    </main>
  );
}

export default Giveaway;
