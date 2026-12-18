import { useEffect, useState } from 'react';

function getTimeLeft(endDate) {
  const target = new Date(endDate).getTime();
  if (!endDate || Number.isNaN(target)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isOver: true };
  }
  const diff = Math.max(0, target - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isOver: diff === 0,
  };
}

export default function useCountdown(endDate) {
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(endDate));

  useEffect(() => {
    const initial = getTimeLeft(endDate);
    setTimeLeft(initial);
    if (initial.isOver) return undefined;

    const timer = setInterval(() => {
      const next = getTimeLeft(endDate);
      setTimeLeft(next);
      if (next.isOver) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [endDate]);

  return timeLeft;
}
