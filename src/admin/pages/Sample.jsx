import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import { Badge, PageHead, Panel, Table } from '../ui';
import styles from '../Admin.module.css';

// Without a backend there are no real records. Only the browser demo's own giveaway and claim are shown.
function Sample({ page, unavailable = false }) {
  const { status, setStatus, claimed, claimStatus, advanceClaimStatus } = useApp();
  const { giveaway } = useData();
  const claims = claimed ? [{ id: 'demo', status: claimStatus }] : [];

  return (
    <>
      <PageHead title={page} text="Sample data mode: the backend is not connected." />
      {unavailable ? (
        <Panel>
          <p className={styles.empty}>This page reads live records, so it needs the backend. Run it locally with the backend to use it.</p>
        </Panel>
      ) : (
        <>
          {page !== 'Claims' && (
            <Panel title="Demo giveaway">
              <p>{giveaway?.title} <Badge value={status} /></p>
              <div className={styles.actions}>
                <button type="button" className={styles.btn} disabled={status === 'ended'} onClick={() => setStatus('ended')}>End giveaway</button>
                <button type="button" className={styles.btn} disabled={status === 'active'} onClick={() => setStatus('active')}>Reopen demo</button>
              </div>
            </Panel>
          )}
          {page !== 'Giveaways' && (
            <Panel title="Demo claim in this browser">
              <Table
                rows={claims}
                empty="No claim has been submitted in this browser."
                columns={[
                  ['Claim', () => 'Demo winner claim'],
                  ['Status', (c) => <Badge value={c.status} />],
                  ['Action', (c) => (c.status === 'delivered' ? 'Completed' : <button type="button" className={styles.btn} onClick={advanceClaimStatus}>Advance status</button>)],
                ]}
              />
            </Panel>
          )}
        </>
      )}
    </>
  );
}

export default Sample;
