import { useState } from 'react';
import { Badge, date, Loaded, Notice, PageHead, Pager, Panel, Table, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Fraud() {
  const [level, setLevel] = useState('');
  const [page, setPage] = useState(1);
  const state = useAdmin(`/fraud?level=${level}&page=${page}`);
  const action = useAction(state.reload);
  const review = (event, reviewStatus) => action.run(`/fraud/${event.id}`, 'PATCH', { reviewStatus }, 'Review saved.');

  return (
    <>
      <PageHead title="Fraud Monitoring" text="Reviewing an event never blocks anyone. A shared IP alone is not proof." />
      <Notice notice={action.notice} />
      <Panel>
        <div className={styles.filters}>
          <select aria-label="Risk level" value={level} onChange={(e) => { setLevel(e.target.value); setPage(1); }}>
            <option value="">All levels</option>
            {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
        <Loaded state={state}>
          {(data) => (
            <>
              <Table rows={data.events} empty="No suspicious activity recorded." columns={[
                ['Risk', (e) => <Badge value={e.riskLevel} />],
                ['Score', (e) => e.riskScore],
                ['Member', (e) => e.userId],
                ['Outcome', (e) => <Badge value={e.action} />],
                ['IP', (e) => e.ip || '-'],
                ['Device', (e) => e.device || '-'],
                ['Signal', (e) => e.reason],
                ['Detected', (e) => date(e.createdAt)],
                ['Review', (e) => (
                  <select aria-label={`Review status for ${e.userId}`} value={e.reviewStatus} disabled={action.busy} onChange={(ev) => review(e, ev.target.value)}>
                    <option value="open">Open</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="dismissed">Dismissed</option>
                    <option value="confirmed">Confirmed</option>
                  </select>
                )],
              ]} />
              <Pager data={data} page={page} setPage={setPage} />
            </>
          )}
        </Loaded>
      </Panel>
    </>
  );
}

export default Fraud;
