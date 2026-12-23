import { useState } from 'react';
import { useData } from '../../context/DataContext';
import { Badge, date, Loaded, Notice, PageHead, Panel, Table, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Winners() {
  const list = useAdmin('/giveaways');
  const { reload } = useData();
  const [chosen, setChosen] = useState('');
  const ended = list.data?.giveaways.filter((g) => g.published && g.status !== 'upcoming') || [];
  const giveaway = ended.find((g) => g.id === chosen) || ended.find((g) => g.status === 'ended') || ended[0];
  const state = useAdmin(`/winners?giveaway=${giveaway?.id || ''}`);
  const action = useAction(async () => { await Promise.all([state.reload(), reload()]); });

  const winners = state.data?.winners || [];
  const pending = winners.filter((w) => !w.published && !w.disqualified);
  const over = giveaway?.status === 'ended';

  const select = () => window.confirm(`Draw winners for "${giveaway.title}"? Prizes that already have enough winners are skipped.`)
    && action.run(`/giveaways/${giveaway.id}/select-winners`, 'POST', undefined, (r) => `${r.summary.reduce((n, s) => n + s.added, 0)} new winners drawn. Verify them, then publish.`);
  const verifyAll = () => window.confirm('Check every pending winner (has an entry, not blocked) and mark the eligible ones verified?')
    && action.run(`/giveaways/${giveaway.id}/verify-winners`, 'POST', undefined, (r) => `${r.verified} verified, ${r.ineligible} not eligible.`);
  const publish = () => window.confirm(`Publish ${pending.length} verified winners? Customers will see them.`)
    && action.run(`/giveaways/${giveaway.id}/publish-winners`, 'POST', undefined, 'Winners published.');
  const disqualify = (w) => window.confirm(`Disqualify ${w.userId}? Run selection again to draw a replacement.`)
    && action.run(`/winners/${w.id}/disqualify`, 'POST', undefined, 'Winner disqualified.');

  return (
    <>
      <PageHead title="Winners" text="Draw, verify, then publish.">
        <button type="button" className={styles.btn} disabled={!over || action.busy} onClick={select}>Run selection</button>
        <button type="button" className={styles.btn} disabled={!pending.some((w) => !w.verified) || action.busy} onClick={verifyAll}>Verify all eligible</button>
        <button type="button" className={styles.primary} disabled={!pending.length || pending.some((w) => !w.verified) || action.busy} onClick={publish}>Publish winners</button>
      </PageHead>
      <Notice notice={action.notice} />
      <Panel>
        <div className={styles.filters}>
          <select aria-label="Giveaway" value={giveaway?.id || ''} onChange={(e) => setChosen(e.target.value)}>
            {ended.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.status})</option>)}
          </select>
        </div>
        {giveaway && !over && <p className={styles.empty}>Selection opens after this giveaway ends.</p>}
        <Loaded state={state}>
          {() => (
            <Table rows={winners} empty="No winners drawn yet." columns={[
              ['Member', (w) => w.userId],
              ['Prize', (w) => w.prize],
              ['Drawn', (w) => date(w.selectedAt)],
              ['State', (w) => <Badge value={w.disqualified ? 'disqualified' : w.published ? 'published' : w.verified ? 'verified' : 'pending'} />],
              ['Actions', (w) => (w.published || w.disqualified ? '-' : (
                <div className={styles.actions}>
                  {!w.verified && <button type="button" className={styles.btn} disabled={action.busy} onClick={() => action.run(`/winners/${w.id}/verify`, 'POST', undefined, `${w.userId} verified.`)}>Verify</button>}
                  <button type="button" className={styles.btn} disabled={action.busy} onClick={() => disqualify(w)}>Disqualify</button>
                </div>
              ))],
            ]} />
          )}
        </Loaded>
      </Panel>
    </>
  );
}

export default Winners;
