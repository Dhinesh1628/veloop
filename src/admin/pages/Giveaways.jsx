import { useState } from 'react';
import { useData } from '../../context/DataContext';
import PrizeFields, { EMPTY_PRIZE } from '../PrizeFields';
import { Badge, date, Loaded, Notice, number, PageHead, Panel, Table, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

// datetime-local inputs work in local time
const toInput = (value) => new Date(new Date(value).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function Editor({ giveaway, copyFrom, onClose, action }) {
  const editing = Boolean(giveaway);
  const locked = editing && (giveaway.entries > 0 || (giveaway.published && giveaway.status === 'active'));
  const [title, setTitle] = useState(giveaway?.title || '');
  const [startAt, setStartAt] = useState(giveaway ? toInput(giveaway.startDate) : '');
  const [endAt, setEndAt] = useState(giveaway ? toInput(giveaway.endDate) : '');
  const [prizes, setPrizes] = useState((giveaway?.prizes || copyFrom?.prizes || [EMPTY_PRIZE]).map((p, i) => ({ ...p, key: i })));

  async function save(e) {
    e.preventDefault();
    const draft = e.nativeEvent.submitter?.value !== 'publish';
    const clean = prizes.map(({ key: _key, participants: _p, slug: _s, highlights: _h, id, ...p }) => ({ ...p, ...(editing ? { id } : {}), position: p.position || '', description: p.description || '' }));
    const body = { title, prizes: clean };
    // untouched dates are not re-sent, so rounding to the minute never counts as a change
    if (!editing || startAt !== toInput(giveaway.startDate)) body.startAt = new Date(startAt).toISOString();
    if (!editing || endAt !== toInput(giveaway.endDate)) body.endAt = new Date(endAt).toISOString();
    const done = editing
      ? await action.run(`/giveaways/${giveaway.id}`, 'PATCH', body, 'Giveaway updated.')
      : await action.run('/giveaways', 'POST', { ...body, draft }, draft ? 'Draft saved.' : 'Giveaway published.');
    if (done) onClose();
  }

  return (
    <Panel title={editing ? `Edit ${giveaway.title}` : 'New giveaway'}>
      <form onSubmit={save}>
        <div className={styles.form}>
          <label className={styles.field}>Title<input value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={80} required /></label>
          <label className={styles.field}>Starts<input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} disabled={locked} required /></label>
          <label className={styles.field}>Ends<input type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} required /></label>
        </div>
        {locked && <p className={styles.empty}>Entries are open, so fees, currencies, winner counts and the prize list are locked.</p>}
        {prizes.map((prize, i) => (
          <div key={prize.key} className={styles.prize}>
            <PrizeFields prize={prize} locked={locked} onChange={(next) => setPrizes(prizes.map((p, j) => (j === i ? next : p)))} />
            {!locked && prizes.length > 1 && <button type="button" className={styles.btn} onClick={() => setPrizes(prizes.filter((_, j) => j !== i))}>Remove prize</button>}
          </div>
        ))}
        <div className={styles.actions}>
          {!locked && prizes.length < 12 && <button type="button" className={styles.btn} onClick={() => setPrizes([...prizes, { ...EMPTY_PRIZE, key: Date.now() }])}>Add prize</button>}
          <button type="submit" value="draft" className={styles.primary} disabled={action.busy}>{editing ? 'Save changes' : 'Save draft'}</button>
          {!editing && <button type="submit" value="publish" className={styles.btn} disabled={action.busy}>Schedule and publish</button>}
          <button type="button" className={styles.btn} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Panel>
  );
}

function Giveaways() {
  const state = useAdmin('/giveaways');
  const { reload } = useData();
  const action = useAction(async () => { await Promise.all([state.reload(), reload()]); });
  const [editing, setEditing] = useState(null); // 'new' | giveaway id

  const end = (g) => window.confirm(`End "${g.title}" now? Entries close immediately and this cannot be undone.`)
    && action.run(`/giveaways/${g.id}/end`, 'POST', undefined, 'Giveaway ended.');

  return (
    <>
      <PageHead title="Giveaways" text="Create, edit, publish and close giveaways.">
        <button type="button" className={styles.primary} onClick={() => setEditing('new')}>New giveaway</button>
      </PageHead>
      <Notice notice={action.notice} />
      <Loaded state={state}>
        {({ giveaways }) => (
          <>
            {editing && (
              <Editor
                key={editing}
                giveaway={giveaways.find((g) => g.id === editing)}
                copyFrom={giveaways[0]}
                action={action}
                onClose={() => setEditing(null)}
              />
            )}
            <Panel>
              <Table rows={giveaways} empty="No giveaways yet." columns={[
                ['Title', (g) => g.title],
                ['ID', (g) => g.id],
                ['Status', (g) => <Badge value={g.published ? g.status : 'draft'} />],
                ['Starts', (g) => date(g.startDate)],
                ['Ends', (g) => date(g.endDate)],
                ['Entries', (g) => number(g.entries)],
                ['Actions', (g) => (
                  <div className={styles.actions}>
                    {!(g.published && g.status === 'ended') && <button type="button" className={styles.btn} onClick={() => setEditing(g.id)}>Edit</button>}
                    {!g.published && <button type="button" className={styles.primary} disabled={action.busy} onClick={() => action.run(`/giveaways/${g.id}/publish`, 'POST', undefined, 'Giveaway published.')}>Publish</button>}
                    {g.published && g.status === 'active' && <button type="button" className={styles.btn} disabled={action.busy} onClick={() => end(g)}>End now</button>}
                  </div>
                )],
              ]} />
            </Panel>
          </>
        )}
      </Loaded>
    </>
  );
}

export default Giveaways;
