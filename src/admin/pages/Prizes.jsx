import { useState } from 'react';
import { useData } from '../../context/DataContext';
import Modal from '../../components/Modal/Modal';
import PrizeFields from '../PrizeFields';
import { Loaded, Notice, number, PageHead, Panel, Table, useAction, useAdmin } from '../ui';
import styles from '../Admin.module.css';

function Prizes() {
  const state = useAdmin('/giveaways');
  const { reload } = useData();
  const action = useAction(async () => { await Promise.all([state.reload(), reload()]); });
  const [chosen, setChosen] = useState('');
  const [draft, setDraft] = useState(null);

  async function save(e, giveaway) {
    e.preventDefault();
    const prizes = giveaway.prizes.map((p) => (p.id === draft.id ? draft : p));
    if (await action.run(`/giveaways/${giveaway.id}`, 'PATCH', { prizes }, 'Prize updated.')) setDraft(null);
  }

  return (
    <>
      <PageHead title="Prizes" text="Prize details, images, fees and winner counts." />
      <Notice notice={action.notice} />
      <Loaded state={state}>
        {({ giveaways }) => {
          const giveaway = giveaways.find((g) => g.id === chosen) || giveaways[0];
          if (!giveaway) return <p className={styles.empty}>No giveaways yet.</p>;
          const closed = giveaway.published && giveaway.status === 'ended';
          return (
            <Panel>
              <div className={styles.filters}>
                <select aria-label="Giveaway" value={giveaway.id} onChange={(e) => setChosen(e.target.value)}>
                  {giveaways.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.id})</option>)}
                </select>
              </div>
              <Table rows={giveaway.prizes} columns={[
                ['Image', (p) => <img src={p.image} alt="" width="48" height="40" style={{ objectFit: 'contain' }} />],
                ['Prize', (p) => p.name],
                ['Fee', (p) => `${number(p.entryFee)} ${p.currency}`],
                ['Winners', (p) => p.winnerCount],
                ['Entries', (p) => number(p.participants)],
                ['Action', (p) => (closed ? 'Closed' : <button type="button" className={styles.btn} onClick={() => setDraft({ ...p })}>Edit</button>)],
              ]} />
              {draft && (
                <Modal title="Edit prize" onClose={() => setDraft(null)}>
                  <form onSubmit={(e) => save(e, giveaway)}>
                    <PrizeFields prize={draft} onChange={setDraft} locked={giveaway.entries > 0 || giveaway.status === 'active'} />
                    <Notice notice={action.notice} />
                    <button type="submit" className={styles.primary} disabled={action.busy}>Save prize</button>
                  </form>
                </Modal>
              )}
            </Panel>
          );
        }}
      </Loaded>
    </>
  );
}

export default Prizes;
