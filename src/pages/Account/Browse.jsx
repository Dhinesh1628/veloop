import { useEffect, useState } from 'react';
import PrizeCard from '../../components/PrizeCard/PrizeCard';
import Winners from '../../components/Winners/Winners';
import ClaimForm from '../../components/ClaimForm/ClaimForm';
import { useData } from '../../context/DataContext';
import { getPublicGiveaways, useApiMode } from '../../services/api';
import grid from '../Giveaway/Giveaway.module.css';
import styles from './Account.module.css';

export function PrizesPage() {
  const { giveaway, prizes, nextStartDate } = useData();
  const [all, setAll] = useState([]);
  useEffect(() => {
    if (useApiMode) getPublicGiveaways().then((d) => setAll(d.giveaways), () => setAll([]));
  }, []);
  const day = (v) => new Date(v).toLocaleDateString('en-IN', { dateStyle: 'medium' });
  const past = all.filter((g) => g.status === 'ended' && g.id !== giveaway?.id);

  return (
    <main className="container py-5">
      <h1>Prizes</h1>
      <p className="text-muted">{giveaway ? `${giveaway.title}` : 'No giveaway is open right now.'}</p>
      <div className={grid.grid}>
        {prizes.map((prize) => <PrizeCard key={prize.id} prize={prize} />)}
      </div>
      <h2 className="h4 mt-5">Upcoming</h2>
      <p className="text-muted">{nextStartDate ? `The next giveaway starts on ${day(nextStartDate)}.` : 'The next giveaway has not been announced.'}</p>
      {past.length > 0 && (
        <>
          <h2 className="h4 mt-4">Ended</h2>
          <ul className={styles.list}>
            {past.map((g) => <li key={g.id}><strong>{g.title}</strong><span>Closed {day(g.endDate)}</span></li>)}
          </ul>
        </>
      )}
    </main>
  );
}

export function WinnersPage() {
  return (
    <main>
      <div className="pt-4"><ClaimForm /></div>
      <Winners heading="h1" />
    </main>
  );
}
