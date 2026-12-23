import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import { Badge, date, Loaded, Notice, number, PageHead, Pager, Panel, Table, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Details({ userId, onClose }) {
  const state = useAdmin(`/participants/${userId}`);
  return (
    <Modal title={`Participant ${userId}`} onClose={onClose}>
      <Loaded state={state}>
        {(d) => (
          <>
            <dl className={styles.details}>
              <dt>Name</dt><dd>{d.participant.name}</dd>
              <dt>Status</dt><dd><Badge value={d.participant.blocked ? 'blocked' : 'active'} /></dd>
              <dt>Wallet</dt><dd>{number(d.participant.balances.VE)} VEs · {number(d.participant.balances.SVE)} SVEs · {number(d.participant.balances.TOKEN)} Tokens</dd>
              <dt>Joined</dt><dd>{date(d.participant.joinedAt)}</dd>
            </dl>
            <h3 className="h6">Entries</h3>
            <Table rows={d.entries} empty="No entries." columns={[['Giveaway', (e) => e.giveaway], ['Prize', (e) => e.prize], ['When', (e) => date(e.createdAt)]]} />
            <h3 className="h6 mt-3">Transactions</h3>
            <Table rows={d.transactions} empty="No transactions." columns={[['Amount', (t) => `${number(t.amount)} ${t.currency}`], ['Balance after', (t) => number(t.balanceAfter)], ['Status', (t) => <Badge value={t.status} />]]} />
            <h3 className="h6 mt-3">Suspicious activity</h3>
            <Table rows={d.fraud} empty="No fraud events." columns={[['Risk', (f) => <Badge value={f.riskLevel} />], ['Score', (f) => f.riskScore], ['When', (f) => date(f.createdAt)]]} />
          </>
        )}
      </Loaded>
    </Modal>
  );
}

function Participants() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const state = useAdmin(`/participants?search=${encodeURIComponent(search)}&status=${status}&page=${page}`);
  const action = useAction(state.reload);

  const toggle = (p) => window.confirm(`${p.blocked ? 'Unblock' : 'Block'} ${p.userId}?`)
    && action.run(`/members/${p.userId}/block`, 'PATCH', { blocked: !p.blocked }, p.blocked ? 'Member unblocked.' : 'Member blocked.');

  return (
    <>
      <PageHead title="Participants" text="Customer accounts and their activity." />
      <Notice notice={action.notice} />
      <Panel>
        <div className={styles.filters}>
          <input type="search" aria-label="Search by member ID or name" placeholder="Search ID or name" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select aria-label="Filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All customers</option>
            <option value="entered">Has entries</option>
            <option value="flagged">Has fraud events</option>
            <option value="active">Not blocked</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
        <Loaded state={state}>
          {(data) => (
            <>
              <Table rows={data.participants} empty="No customers match." columns={[
                ['Member', (p) => p.userId],
                ['Name', (p) => p.name],
                ['Entries', (p) => p.entries],
                ['Flags', (p) => (p.flags ? <Badge value="open" /> : 0)],
                ['Status', (p) => <Badge value={p.blocked ? 'blocked' : 'active'} />],
                ['Actions', (p) => (
                  <div className={styles.actions}>
                    <button type="button" className={styles.btn} onClick={() => setOpen(p.userId)}>View</button>
                    <button type="button" className={styles.btn} disabled={action.busy} onClick={() => toggle(p)}>{p.blocked ? 'Unblock' : 'Block'}</button>
                  </div>
                )],
              ]} />
              <Pager data={data} page={page} setPage={setPage} />
            </>
          )}
        </Loaded>
      </Panel>
      {open && <Details userId={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export default Participants;
