import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useData } from '../../context/DataContext';
import {
  downloadClaimsCsv,
  endGiveawayAdmin,
  getAdminOverview,
  getErrorMessage,
  selectWinnersAdmin,
  updateAdminClaimStatus,
  useApiMode,
} from '../../services/api';
import Members from './Members';
import ScheduleNext from './ScheduleNext';
import styles from './Admin.module.css';

const NEXT_STATUS = {
  submitted: 'processing',
  processing: 'delivered',
};

function Admin() {
  const { user, status: mockStatus, setStatus: setMockStatus, claimed, claimStatus, claimDetails, advanceClaimStatus } = useApp();
  const { giveaway, reload } = useData();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [endingGiveaway, setEndingGiveaway] = useState(false);
  const [selectingWinners, setSelectingWinners] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [updatingClaimId, setUpdatingClaimId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    if (!useApiMode || user?.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      setOverview(await getAdminOverview());
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!user || user.role !== 'admin') {
    return (
      <main className="container section">
        <div className={styles.card}>
          <h1>Admin Access Required</h1>
          <p className="text-muted">
            {useApiMode
              ? 'Sign in with an admin account to manage claims and winner selection.'
              : 'Sign in with the admin demo account (VE90001) to manage claims and winner selection.'}
          </p>
          <div className="d-flex gap-2">
            <Link to="/login" className="btn btn-green">Go to login</Link>
            <Link to="/" className="btn btn-outline-green">Back to giveaways</Link>
          </div>
        </div>
      </main>
    );
  }

  async function handleStatusChange(claimId, nextStatus) {
    setMessage('');
    setError('');
    setUpdatingClaimId(claimId);
    try {
      await updateAdminClaimStatus(claimId, nextStatus);
      setMessage(`Claim status updated to "${nextStatus}".`);
      await loadOverview();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingClaimId(null);
    }
  }

  async function handleExport() {
    setMessage('');
    setError('');
    setExporting(true);
    try {
      await downloadClaimsCsv();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  async function handleEndGiveaway() {
    setMessage('');
    setError('');
    setEndingGiveaway(true);
    try {
      if (useApiMode) {
        await endGiveawayAdmin(giveaway.id);
        await Promise.all([reload(), loadOverview()]);
      } else {
        setMockStatus('ended');
      }
      setMessage('Giveaway closed. You can now run winner selection.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setEndingGiveaway(false);
    }
  }

  async function handleSelectWinners() {
    setMessage('');
    setError('');
    setSelectingWinners(true);
    try {
      if (useApiMode) {
        const { summary } = await selectWinnersAdmin(giveaway.id);
        const added = summary.reduce((sum, item) => sum + item.added, 0);
        setMessage(`Winner selection finished (${added} new winners selected).`);
        await Promise.all([reload(), loadOverview()]);
      } else {
        setMessage('Mock mode already includes demo winners when status is Ended.');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSelectingWinners(false);
    }
  }

  const activeGiveaway = useApiMode ? overview?.giveaway || giveaway : { ...giveaway, status: mockStatus };
  const claims = useApiMode
    ? overview?.claims || []
    : claimed
      ? [
          {
            id: 'mock-claim',
            userId: 'VE10025',
            prizeName: 'Apple Watch Series 9',
            status: claimStatus,
            destination: claimDetails?.email || `${claimDetails?.city || 'Hyderabad'}, ${claimDetails?.state || 'Telangana'}`,
          },
        ]
      : [];
  const logs = useApiMode ? overview?.logs || [] : [];

  return (
    <main className="container section">
      <div className={styles.header}>
        <div>
          <h1>Admin Dashboard</h1>
          <p className="text-muted mb-0">
            Manage giveaway lifecycle, winner selection, claim fulfillment, and risk audit logs.
          </p>
        </div>
        <Link to="/" className="btn btn-outline-green btn-sm">View Giveaway Page</Link>
      </div>

      {message && <div className={styles.notice}>{message}</div>}
      {error && <div className={styles.errorBox}>{error}</div>}

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className={styles.statCard}>
            <span>Current Giveaway</span>
            <strong>{activeGiveaway?.title}</strong>
            <small>Status: {activeGiveaway?.status?.toUpperCase()}</small>
          </div>
        </div>
        <div className="col-md-4">
          <div className={styles.statCard}>
            <span>Total Entries</span>
            <strong>{activeGiveaway?.participants?.toLocaleString('en-IN') || 0}</strong>
            <small>Winners recorded: {useApiMode ? overview?.winnerCount ?? 0 : 'Mock mode'}</small>
          </div>
        </div>
        <div className="col-md-4">
          <div className={styles.statCard}>
            <span>Quick Actions</span>
            <div className="d-flex flex-wrap gap-2 mt-2">
              {activeGiveaway?.status !== 'ended' && (
                <button
                  type="button"
                  className="btn btn-outline-green btn-sm"
                  onClick={handleEndGiveaway}
                  disabled={endingGiveaway}
                >
                  {endingGiveaway ? 'Ending...' : 'End Giveaway'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-green btn-sm"
                onClick={handleSelectWinners}
                disabled={activeGiveaway?.status !== 'ended' || selectingWinners}
              >
                {selectingWinners ? 'Selecting...' : 'Select Winners'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <section className={styles.sectionCard}>
        <div className={styles.sectionTop}>
          <h2>Prize Claims</h2>
          {useApiMode && (
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-outline-green btn-sm" onClick={handleExport} disabled={claims.length === 0 || exporting}>
                {exporting ? 'Exporting...' : 'Export CSV'}
              </button>
              <button type="button" className="btn btn-outline-green btn-sm" onClick={loadOverview} disabled={loading}>
                {loading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          )}
        </div>

        {claims.length === 0 ? (
          <p className="text-muted mb-0">No prize claims submitted yet for this giveaway.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th>Winner</th>
                  <th>Prize</th>
                  <th>Destination</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => {
                  const nextStatus = NEXT_STATUS[claim.status];
                  return (
                    <tr key={claim.id}>
                      <td>{claim.userId}</td>
                      <td>{claim.prizeName}</td>
                      <td>{claim.destination}</td>
                      <td>
                        <span className={styles[`status_${claim.status}`] || styles.badge}>{claim.status}</span>
                      </td>
                      <td>
                        {nextStatus ? (
                          <button
                            type="button"
                            className="btn btn-green btn-sm"
                            disabled={updatingClaimId === claim.id}
                            onClick={() =>
                              useApiMode ? handleStatusChange(claim.id, nextStatus) : advanceClaimStatus()
                            }
                          >
                            {updatingClaimId === claim.id ? 'Updating...' : `Mark ${nextStatus}`}
                          </button>
                        ) : (
                          <span className="text-muted">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {useApiMode && <ScheduleNext />}
      {useApiMode && <Members />}

      {useApiMode && (
        <section className={styles.sectionCard}>
          <h2>Recent Audit & Risk Logs</h2>
          {logs.length === 0 ? (
            <p className="text-muted mb-0">No audit entries yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>User</th>
                    <th>Prize</th>
                    <th>Result</th>
                    <th>Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td><code>{log.action}</code></td>
                      <td>{log.userId || '-'}</td>
                      <td>{log.prizeId || '-'}</td>
                      <td>{log.result || '-'}</td>
                      <td>
                        {log.riskLevel ? (
                          <span className={['HIGH', 'CRITICAL'].includes(log.riskLevel) ? styles.riskHigh : styles.riskLow}>
                            {log.riskLevel} ({log.riskScore})
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default Admin;
