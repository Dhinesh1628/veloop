import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDraw, getErrorMessage, useApiMode } from '../../services/api';
import { verifyDraw } from '../../utils/verifyDraw';

const when = (v) => new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

function Draw() {
  const { id } = useParams();
  const [state, setState] = useState({ data: null, error: '' });
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!useApiMode) return;
    getDraw(id).then(
      (data) => setState({ data, error: '' }),
      (err) => setState({ data: null, error: getErrorMessage(err) }),
    );
  }, [id]);

  async function run() {
    setChecking(true);
    setCheck(await verifyDraw(state.data));
    setChecking(false);
  }

  const { data, error } = state;
  return (
    <main className="container section" style={{ maxWidth: 760, overflowWrap: 'anywhere' }}>
      <h1 className="section-heading">Check the draw</h1>
      <p className="section-text">Winners are decided by a secret number whose fingerprint is published before entries close.</p>
      {!useApiMode && <p>Draw records need the backend, so there is nothing to check with sample data.</p>}
      {error && <p className="text-danger" role="alert">{error}</p>}
      {useApiMode && !data && !error && <p>Loading...</p>}
      {data && (
        <>
          <h2 className="h5">{data.title}</h2>
          {data.commitment ? (
            <>
              <p className="mb-1">Fingerprint (SHA-256), published {when(data.committedAt)}:</p>
              <p><code>{data.commitment}</code></p>
              {!data.committedBeforeClose && <p className="text-danger">This fingerprint was published after entries closed, so it cannot prove the draw was fixed in advance.</p>}
            </>
          ) : (
            <p>This giveaway was drawn before verifiable draws were added.</p>
          )}
          {data.commitment && !data.revealed && <p>The secret number is revealed once the winners are published. Note the fingerprint now and compare it later.</p>}
          {data.revealed && (
            <>
              <p className="mb-1">Revealed secret number:</p>
              <p><code>{data.seed}</code></p>
              <button type="button" className="btn btn-green" onClick={run} disabled={checking}>{checking ? 'Checking...' : 'Check it in my browser'}</button>
              {check && (
                <ul className="mt-3" role="status">
                  <li>{check.fingerprintMatches ? '✓ The number matches the fingerprint' : '✗ The number does NOT match the fingerprint'}</li>
                  {check.results.map((r) => <li key={r.prizeId}>{r.matches ? '✓' : '✗'} {r.name}: winners {r.matches ? 'reproduced' : 'do NOT match'}</li>)}
                </ul>
              )}
              <h2 className="h5 mt-4">Entry tickets</h2>
              {data.prizes.map((p) => (
                <details key={p.prizeId} className="mb-2">
                  <summary>{p.name}: {p.tickets.length} entries, {p.winners.length} winners, {p.skipped.length} passed over</summary>
                  <p className="small mt-2">Winning: {p.winners.join(', ') || 'none'}</p>
                  {p.skipped.length > 0 && <p className="small">Passed over (blocked or disqualified): {p.skipped.join(', ')}</p>}
                  <p className="small text-muted">All tickets: {p.tickets.join(', ')}</p>
                </details>
              ))}
              <p className="text-muted small">Find your ticket number under <Link to="/my-participations">My participations</Link> and check it is listed.</p>
            </>
          )}
        </>
      )}
    </main>
  );
}

export default Draw;
