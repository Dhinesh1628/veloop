import { useState } from 'react';
import { date, Loaded, PageHead, Pager, Panel, Table, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Audit() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const state = useAdmin(`/audit?action=${action}&page=${page}`);
  return (
    <>
      <PageHead title="Audit Logs" text="A read-only record. Nothing here can be edited or deleted from the app." />
      <Panel>
        <Loaded state={state}>
          {(data) => (
            <>
              <div className={styles.filters}>
                <select aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
                  <option value="">All actions</option>
                  {data.actions.map((a) => <option key={a}>{a}</option>)}
                </select>
              </div>
              <Table rows={data.logs} empty="No records." columns={[
                ['When', (l) => date(l.createdAt)], ['Action', (l) => l.action], ['Admin', (l) => l.admin || '-'],
                ['Member', (l) => (l.userId === l.admin ? '-' : l.userId || '-')], ['Giveaway', (l) => l.giveaway || '-'],
                ['Prize', (l) => l.prizeId || '-'], ['Result', (l) => l.result || '-'],
              ]} />
              <Pager data={data} page={page} setPage={setPage} />
            </>
          )}
        </Loaded>
      </Panel>
    </>
  );
}

export default Audit;
