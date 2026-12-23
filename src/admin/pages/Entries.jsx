import { useState } from 'react';
import { Badge, date, Loaded, number, PageHead, Pager, Panel, Table, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Ledger({ title, text, path, field, columns }) {
  const [giveaway, setGiveaway] = useState('');
  const [page, setPage] = useState(1);
  const list = useAdmin('/giveaways');
  const state = useAdmin(`${path}?giveaway=${giveaway}&page=${page}`);
  return (
    <>
      <PageHead title={title} text={text} />
      <Panel>
        <div className={styles.filters}>
          <select aria-label="Giveaway" value={giveaway} onChange={(e) => { setGiveaway(e.target.value); setPage(1); }}>
            <option value="">All giveaways</option>
            {list.data?.giveaways.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </div>
        <Loaded state={state}>
          {(data) => (
            <>
              <Table rows={data[field]} columns={columns} />
              <Pager data={data} page={page} setPage={setPage} />
            </>
          )}
        </Loaded>
      </Panel>
    </>
  );
}

export function Entries() {
  return (
    <Ledger title="Entries" text="Every recorded giveaway entry." path="/entries" field="entries" columns={[
      ['Member', (e) => e.userId], ['Giveaway', (e) => e.giveaway], ['Prize', (e) => e.prize],
      ['Fee', (e) => `${number(e.amount)} ${e.currency}`], ['When', (e) => date(e.createdAt)],
    ]} />
  );
}

export function Transactions() {
  return (
    <Ledger title="Transactions" text="Wallet deductions for entries. Read only." path="/transactions" field="transactions" columns={[
      ['Member', (t) => t.userId], ['Prize', (t) => t.prize], ['Type', (t) => t.type],
      ['Amount', (t) => `${number(t.amount)} ${t.currency}`], ['Before', (t) => number(t.balanceBefore)],
      ['After', (t) => number(t.balanceAfter)], ['Status', (t) => <Badge value={t.status} />], ['When', (t) => date(t.createdAt)],
    ]} />
  );
}
