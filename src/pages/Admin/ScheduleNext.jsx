import { useState } from 'react';
import { getErrorMessage, scheduleGiveawayAdmin } from '../../services/api';
import { useData } from '../../context/DataContext';
import styles from './Admin.module.css';

function ScheduleNext() {
  const { nextStartDate, reload } = useData();
  const [title, setTitle] = useState('');
  const [startAt, setStartAt] = useState('');
  const [days, setDays] = useState(14);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await scheduleGiveawayAdmin({ title, startAt: new Date(startAt).toISOString(), durationDays: Number(days) });
      await reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.sectionCard}>
      <h2>Next Giveaway</h2>
      {nextStartDate ? (
        <p className="mb-0">Scheduled to start on {new Date(nextStartDate).toLocaleString('en-IN')}.</p>
      ) : (
        <form onSubmit={handleSubmit} className="row g-3 align-items-end">
          <label className="col-md-4">
            Title
            <input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={80} required />
          </label>
          <label className="col-md-4">
            Starts
            <input type="datetime-local" className="form-control" value={startAt} onChange={(e) => setStartAt(e.target.value)} required />
          </label>
          <label className="col-md-2">
            Days
            <input type="number" className="form-control" min="1" max="60" value={days} onChange={(e) => setDays(e.target.value)} required />
          </label>
          <div className="col-md-2">
            <button type="submit" className="btn btn-green w-100" disabled={saving}>
              {saving ? 'Saving...' : 'Schedule'}
            </button>
          </div>
          <p className="text-muted small mb-0">Uses the same prizes. It must start at least 7 days after the current giveaway closes.</p>
        </form>
      )}
      {error && <div className={`${styles.errorBox} mt-3 mb-0`}>{error}</div>}
    </section>
  );
}

export default ScheduleNext;
