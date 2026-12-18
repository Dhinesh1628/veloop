import { useCallback, useEffect, useRef, useState } from 'react';
import { getAdminMembers, getErrorMessage, setMemberBlocked } from '../../services/api';
import styles from './Admin.module.css';

function Members() {
  const [search, setSearch] = useState('');
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const data = await getAdminMembers(search);
      if (reqId === requestIdRef.current) {
        setMembers(data.members || []);
      }
    } catch (err) {
      if (reqId === requestIdRef.current) {
        setError(getErrorMessage(err));
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  async function toggle(member) {
    setError('');
    setTogglingId(member.userId);
    try {
      await setMemberBlocked(member.userId, !member.blocked);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <section className={styles.sectionCard}>
      <h2>Members</h2>
      <input
        type="search"
        className="form-control mb-3"
        placeholder="Search by member ID, e.g. VE10025"
        aria-label="Search members"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {error && <div className={styles.errorBox}>{error}</div>}
      {loading && members.length === 0 ? (
        <p className="text-muted mb-0">Loading members...</p>
      ) : members.length === 0 ? (
        <p className="text-muted mb-0">No members found.</p>
      ) : (
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>Member ID</th>
                <th>Name</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.userId}>
                  <td>{member.userId}</td>
                  <td>{member.name}</td>
                  <td>
                    <span className={member.blocked ? styles.riskHigh : styles.riskLow}>
                      {member.blocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td>
                    {member.role === 'admin' ? (
                      <span className="text-muted">Admin</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-outline-green btn-sm"
                        disabled={togglingId === member.userId}
                        onClick={() => toggle(member)}
                      >
                        {togglingId === member.userId ? 'Updating...' : member.blocked ? 'Unblock' : 'Block'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default Members;
