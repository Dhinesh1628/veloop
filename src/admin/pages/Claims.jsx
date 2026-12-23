import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import { downloadClaimsCsv, getErrorMessage } from '../../services/api';
import { Badge, date, Loaded, Notice, PageHead, Pager, Panel, Table, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

// what can happen next from each status
const NEXT = {
  submitted: [['processing', 'Approve'], ['rejected', 'Reject']],
  processing: [['delivered', 'Mark completed'], ['rejected', 'Reject']],
};

function Review({ id, onClose, onChange }) {
  const state = useAdmin(`/claims/${id}`);
  const [note, setNote] = useState('');
  const action = useAction(async () => { setNote(''); await Promise.all([state.reload(), onChange()]); });

  const move = (status) => action.run(`/claims/${id}/status`, 'PATCH', { status, ...(note.trim() ? { note: note.trim() } : {}) }, `Claim ${status}.`);

  return (
    <Modal title="Review claim" onClose={onClose}>
      <Loaded state={state}>
        {({ claim }) => (
          <>
            <dl className={styles.details}>
              <dt>Member</dt><dd>{claim.userId} · {claim.name}{claim.blocked && <> <Badge value="blocked" /></>}</dd>
              <dt>Prize</dt><dd>{claim.prize}</dd>
              <dt>Status</dt><dd><Badge value={claim.status} /></dd>
              {Object.entries(claim.details).map(([key, value]) => (
                <div key={key} style={{ display: 'contents' }}><dt>{key}</dt><dd>{value}</dd></div>
              ))}
            </dl>
            {claim.notes.map((n) => <p key={n.at} className={styles.empty}>{n.by}, {date(n.at)}: {n.text}</p>)}
            <label className={styles.field}>
              Internal note (required to reject)
              <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <Notice notice={action.notice} />
            <div className={`${styles.actions} mt-3`}>
              <button type="button" className={styles.btn} disabled={!note.trim() || action.busy} onClick={() => action.run(`/claims/${id}/notes`, 'POST', { text: note.trim() }, 'Note added.')}>Add note</button>
              {(NEXT[claim.status] || []).map(([status, label]) => (
                <button key={status} type="button" className={status === 'rejected' ? styles.btn : styles.primary} disabled={action.busy || (status === 'rejected' && !note.trim())} onClick={() => move(status)}>{label}</button>
              ))}
            </div>
          </>
        )}
      </Loaded>
    </Modal>
  );
}

function Claims() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [notice, setNotice] = useState(null);
  const state = useAdmin(`/claims?status=${status}&page=${page}`);

  const exportCsv = () => downloadClaimsCsv().catch((err) => setNotice({ ok: false, text: getErrorMessage(err) }));

  return (
    <>
      <PageHead title="Claims" text="Verify and fulfil prize claims. Opening one is logged.">
        <button type="button" className={styles.btn} onClick={exportCsv}>Export current giveaway (CSV)</button>
      </PageHead>
      <Notice notice={notice} />
      <Panel>
        <div className={styles.filters}>
          <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="submitted">Awaiting verification</option>
            <option value="processing">Approved, processing</option>
            <option value="delivered">Completed</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <Loaded state={state}>
          {(data) => (
            <>
              <Table rows={data.claims} empty="No claims submitted." columns={[
                ['Member', (c) => c.userId], ['Prize', (c) => c.prize], ['Giveaway', (c) => c.giveaway],
                ['Submitted', (c) => date(c.createdAt)], ['Status', (c) => <Badge value={c.status} />],
                ['Action', (c) => <button type="button" className={styles.btn} onClick={() => setOpen(c.id)}>Review</button>],
              ]} />
              <Pager data={data} page={page} setPage={setPage} />
            </>
          )}
        </Loaded>
      </Panel>
      {open && <Review id={open} onClose={() => setOpen(null)} onChange={state.reload} />}
    </>
  );
}

export default Claims;
