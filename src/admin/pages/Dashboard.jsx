import { Link } from 'react-router-dom';
import { Badge, date, Loaded, number, PageHead, Panel, Table, useAdmin } from '../ui';
import styles from '../Admin.module.css';

const TOTALS = [
  ['customers', 'Registered customers'],
  ['activeGiveaways', 'Active giveaways'],
  ['upcomingGiveaways', 'Upcoming giveaways'],
  ['endedGiveaways', 'Ended giveaways'],
  ['participants', 'Participants'],
  ['entries', 'Entries'],
  ['pendingClaims', 'Pending claims'],
  ['claimsAwaitingVerification', 'Claims awaiting verification'],
  ['highRiskEvents', 'High and critical fraud events'],
];

function Bars({ data }) {
  if (!data.length) return <p className={styles.empty}>No entries yet.</p>;
  const max = Math.max(1, ...data.map((d) => d.value));
  return data.map((d) => (
    <div key={d.label} className={styles.bar}>
      <span title={d.label}>{d.label}</span>
      <div className={styles.track}><i style={{ width: `${(d.value / max) * 100}%` }} /></div>
      <b>{number(d.value)}</b>
    </div>
  ));
}

function Dashboard() {
  const state = useAdmin('/stats');
  return (
    <>
      <PageHead title="Dashboard" text="Live figures from the database.">
        <button type="button" className={styles.btn} onClick={state.reload}>Refresh</button>
      </PageHead>
      <Loaded state={state}>
        {(data) => (
          <>
            <div className={styles.stats}>
              {TOTALS.map(([key, label]) => (
                <div key={key} className={styles.stat}><span>{label}</span><strong>{number(data.totals[key])}</strong></div>
              ))}
            </div>
            <div className={styles.two}>
              <Panel title={`Entries by prize${data.currentTitle ? ` · ${data.currentTitle}` : ''}`}><Bars data={data.entriesByPrize} /></Panel>
              <Panel title="Entries per day, last 14 days"><Bars data={data.entriesByDay} /></Panel>
            </div>
            <div className={styles.two}>
              <Panel title="Recent giveaways">
                <Table rows={data.recentGiveaways} columns={[
                  ['Title', (g) => <Link to="/admin/giveaways">{g.title}</Link>],
                  ['Status', (g) => <Badge value={g.published ? g.status : 'draft'} />],
                  ['Closes', (g) => date(g.endDate)],
                ]} />
              </Panel>
              <Panel title="Recent participant activity">
                <Table rows={data.recentEntries} columns={[
                  ['Member', (e) => e.userId], ['Prize', (e) => e.prize], ['When', (e) => date(e.createdAt)],
                ]} />
              </Panel>
              <Panel title="Recent claims">
                <Table rows={data.recentClaims} empty="No claims yet." columns={[
                  ['Member', (c) => c.userId], ['Prize', (c) => c.prize], ['Status', (c) => <Badge value={c.status} />],
                ]} />
              </Panel>
              <Panel title="Recent admin actions">
                <Table rows={data.recentActions} empty="No admin actions recorded yet." columns={[
                  ['Action', (a) => a.action], ['Admin', (a) => a.admin], ['When', (a) => date(a.createdAt)],
                ]} />
              </Panel>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}

export default Dashboard;
