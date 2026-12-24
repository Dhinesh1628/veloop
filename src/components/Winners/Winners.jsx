import { useApiMode } from '../../services/api';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { maskUserId } from '../../utils/helpers';
import styles from './Winners.module.css';

const CATEGORY = { physical: 'Device', gift_card: 'Gift card', digital: 'Voucher' };

function categoryOf(winner, prizes) {
  const type = winner.category || prizes.find((p) => p.name.startsWith(winner.prize))?.type;
  return CATEGORY[type] || '—';
}

let revealed = false; // play the reveal once per visit, not on every tab switch

function CurrentWinners() {
  const { status, user, joined } = useApp();
  const { prizes, currentWinners, giveaway } = useData();
  const [revealing, setRevealing] = useState(() => status === 'ended' && !revealed);

  useEffect(() => {
    if (status !== 'ended') {
      revealed = false;
      return undefined;
    }
    if (revealed) return undefined;
    setRevealing(true);
    const timer = setTimeout(() => {
      revealed = true;
      setRevealing(false);
    }, 1800);
    return () => clearTimeout(timer);
  }, [status]);
  const [query, setQuery] = useState('');
  const [onlyMe, setOnlyMe] = useState(false);

  if (status === 'active') {
    return (
      <div className={styles.empty}>
        <h3>Giveaway is still live</h3>
        <p>{giveaway.title} · Status: LIVE</p>
        <p>Winner announcement: coming after the giveaway ends.</p>
      </div>
    );
  }

  if (status === 'upcoming') {
    return (
      <div className={styles.empty}>
        <h3>The next giveaway hasn't started yet</h3>
        <p>Check the Previous Winners tab for past results.</p>
      </div>
    );
  }

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPrizes = prizes
    .map((prize) => {
      const ids = currentWinners[prize.id] || [];
      const matchingIds = ids.filter((id) => {
        if (onlyMe && user?.id !== id) return false;
        if (!normalizedQuery) return true;
        return (
          prize.name.toLowerCase().includes(normalizedQuery) ||
          id.toLowerCase().includes(normalizedQuery) ||
          maskUserId(id).toLowerCase().includes(normalizedQuery)
        );
      });
      return { prize, matchingIds };
    })
    .filter(({ matchingIds }) => matchingIds.length > 0);

  if (revealing || Object.values(currentWinners).every((ids) => !ids?.length)) {
    return (
      <div className={styles.empty}>
        <h3>Selecting winners...</h3>
        <p>The results will appear here once they are final.</p>
      </div>
    );
  }

  const won = user && prizes.some((p) => currentWinners[p.id]?.includes(user.id));

  return (
    <>
      {user && !won && (
        <div className={styles.empty}>
          <h3>{joined.length > 0 ? 'Thanks for participating!' : "Didn't win this time?"}</h3>
          <p>Better luck next time. Keep participating for the next giveaway.</p>
          <Link to="/prizes" className="btn btn-outline-green">Explore next giveaway</Link>
        </div>
      )}
      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search prize or user ID..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search current winners"
        />
        {user && (
          <label className={styles.toggle}>
            <input type="checkbox" checked={onlyMe} onChange={(e) => setOnlyMe(e.target.checked)} />
            My wins only
          </label>
        )}
      </div>

      {filteredPrizes.length === 0 ? (
        <div className={styles.empty}>
          <h3>No matching winners</h3>
          <p>Try clearing your search or filter.</p>
        </div>
      ) : (
        <div className={`row g-3 ${styles.reveal}`}>
          {filteredPrizes.map(({ prize, matchingIds }) => (
            <div key={prize.id} className="col-sm-6 col-lg-4">
              <div className={styles.card}>
                <h3>{prize.name}</h3>
                <p>{matchingIds.length} {matchingIds.length === 1 ? 'winner' : 'winners'}</p>
                <ul>
                  {matchingIds.map((id) => (
                    <li key={id} className={user?.id === id ? styles.me : ''}>
                      {maskUserId(id)} {user?.id === id && '(You)'}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function PreviousWinners() {
  const { status } = useApp();
  const { prizes, currentWinners, previousWinners, giveaway } = useData();
  const [selectedGiveaway, setSelectedGiveaway] = useState('ALL');
  const [query, setQuery] = useState('');

  let list = previousWinners;

  // once the next giveaway is announced, this month's winners move here
  if (status === 'upcoming') {
    const date = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const archived = prizes.flatMap((p) =>
      (currentWinners[p.id] || []).map((userId) => ({ userId, prize: p.name, giveaway: giveaway.title, date })),
    );
    list = [...archived, ...previousWinners];
  }

  const giveawayNames = Array.from(new Set(list.map((w) => w.giveaway)));
  const normalizedQuery = query.trim().toLowerCase();

  const filteredList = list.filter((w) => {
    if (selectedGiveaway !== 'ALL' && w.giveaway !== selectedGiveaway) return false;
    if (!normalizedQuery) return true;
    return (
      w.prize.toLowerCase().includes(normalizedQuery) ||
      w.giveaway.toLowerCase().includes(normalizedQuery) ||
      maskUserId(w.userId).toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <>
      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search prize or user ID..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search previous winners"
        />
        <select
          className={styles.filterSelect}
          value={selectedGiveaway}
          onChange={(e) => setSelectedGiveaway(e.target.value)}
          aria-label="Filter by giveaway"
        >
          <option value="ALL">All giveaways</option>
          {giveawayNames.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
      </div>

      {list.length === 0 ? (
        <div className={styles.empty}>
          <h3>No previous winners yet</h3>
          <p>Previous winners will appear here after a giveaway is completed.</p>
        </div>
      ) : filteredList.length === 0 ? (
        <div className={styles.empty}>
          <h3>No matching records</h3>
          <p>Try another giveaway or search term.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className={`table ${styles.table}`}>
            <thead>
              <tr><th>User</th><th>Prize</th><th>Category</th><th>Giveaway</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {filteredList.map((w, index) => (
                <tr key={`${w.userId}-${w.giveaway}-${index}`}>
                  <td>{maskUserId(w.userId)}</td>
                  <td>{w.prize}</td>
                  <td>{categoryOf(w, prizes)}</td>
                  <td>{w.giveaway}</td>
                  <td>{w.date}</td>
                  <td>{w.status || 'Winner'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Winners({ heading: Heading = 'h2' }) {
  const [tab, setTab] = useState('current');
  const { status } = useApp();
  const { giveaway } = useData();

  // the Winners tab becomes the active one as soon as the giveaway ends
  useEffect(() => {
    if (status === 'ended') setTab('current');
  }, [status]);
  const currentTabRef = useRef(null);
  const previousTabRef = useRef(null);

  function handleTabKeyDown(e) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = tab === 'current' ? 'previous' : 'current';
      setTab(next);
      (next === 'current' ? currentTabRef : previousTabRef).current?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setTab('current');
      currentTabRef.current?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setTab('previous');
      previousTabRef.current?.focus();
    }
  }

  return (
    <section id="winners" className="section">
      <div className="container">
        <Heading className="section-heading">Winners</Heading>
        <p className="section-text">User IDs are partly hidden to protect privacy.</p>

        <div className={styles.tabs} role="tablist" aria-label="Winner lists" onKeyDown={handleTabKeyDown}>
          <button
            ref={currentTabRef}
            type="button"
            id="tab-current"
            role="tab"
            aria-selected={tab === 'current'}
            aria-controls="panel-current"
            tabIndex={tab === 'current' ? 0 : -1}
            onClick={() => setTab('current')}
          >
            Winners
          </button>
          <button
            ref={previousTabRef}
            type="button"
            id="tab-previous"
            role="tab"
            aria-selected={tab === 'previous'}
            aria-controls="panel-previous"
            tabIndex={tab === 'previous' ? 0 : -1}
            onClick={() => setTab('previous')}
          >
            Previous Winners
          </button>
        </div>

        <div
          role="tabpanel"
          id={tab === 'current' ? 'panel-current' : 'panel-previous'}
          aria-labelledby={tab === 'current' ? 'tab-current' : 'tab-previous'}
          tabIndex={0}
        >
          {tab === 'current' ? <CurrentWinners /> : <PreviousWinners />}
        </div>
      </div>
      {useApiMode && giveaway?.id && (
        <p className="text-center small mt-4 mb-0"><Link to={`/draw/${giveaway.id}`}>How to check this draw yourself</Link></p>
      )}
    </section>
  );
}

export default Winners;
