import { useEffect, useRef } from 'react';
import useCountdown from '../../hooks/useCountdown';
import styles from './Countdown.module.css';

function Countdown({ endDate, onEnd, inline = false }) {
  const { days, hours, minutes, seconds, isOver } = useCountdown(endDate);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    if (isOver && onEndRef.current) onEndRef.current();
  }, [isOver]);

  const units = [
    { short: 'd', label: 'Days', value: days },
    { short: 'h', label: 'Hours', value: hours },
    { short: 'm', label: 'Minutes', value: minutes },
    { short: 's', label: 'Seconds', value: seconds },
  ];

  return (
    <div className={inline ? styles.inline : styles.countdown} role="timer" aria-live="off">
      {units.map((unit) => (
        <div key={unit.label} className={styles.unit}>
          <span className={styles.value}>
            {String(unit.value).padStart(2, '0')}
            <span className={styles.suffix}>{unit.short}</span>
          </span>
          <span className={styles.label}>{unit.label}</span>
        </div>
      ))}
    </div>
  );
}

export default Countdown;
