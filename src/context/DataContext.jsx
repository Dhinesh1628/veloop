import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getGiveawayData } from '../services/api';
import { faqs, rules, stats, recentWinners } from '../data/giveawayData';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getGiveawayData());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // faqs, rules and stats are page content, they stay in the frontend for now
  const value = { ...data, faqs, rules, stats, recentWinners, loading, error, reload: load };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
