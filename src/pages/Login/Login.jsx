import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { demoUser } from '../../data/giveawayData';
import { getErrorMessage, useApiMode } from '../../services/api';
import styles from './Login.module.css';

const DEMO_ACCOUNTS = [
  { id: 'VE10025', label: 'Demo User (VE10025)' },
  { id: 'VE20001', label: 'Low Balance (VE20001)' },
  { id: 'VE90001', label: 'Admin (VE90001)' },
];

function Login() {
  const { login } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const signup = params.get('signup') === '1';
  const [userId, setUserId] = useState(useApiMode ? '' : demoUser.id);
  const [password, setPassword] = useState(useApiMode ? '' : 'demo-password');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const targetId = userId.trim();
      const authedUser = await login(targetId, password);
      if (next && next.startsWith('/giveaway/')) {
        navigate(next);
      } else {
        navigate(authedUser?.role === 'admin' ? '/admin' : '/');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container section">
      <div className={styles.wrap}>
        <Link to="/" className={styles.back}>
          <ArrowLeft size={16} /> Back to giveaways
        </Link>

        <div className={styles.card}>
          <div className={styles.badge}>
            <ShieldCheck size={16} /> VELOOP Rewards Account
          </div>
          <h1 className={styles.title}>Sign in to continue</h1>
          {signup && (
            <p className="alert alert-light border" role="status">
              Creating a new account isn't available in this demo. New members register through VELOOP Rewards.
            </p>
          )}
          <p className={styles.subtitle}>
            {useApiMode
              ? 'Enter your VELOOP Rewards member ID and password to continue.'
              : 'Use a demo member ID below to test standard participation, low balance, or admin controls.'}
          </p>

          {!useApiMode && (
            <div className={styles.presets} role="group" aria-label="Demo accounts">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  className={userId.trim() === acc.id ? styles.presetActive : styles.presetBtn}
                  onClick={() => setUserId(acc.id)}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <label className={styles.field}>
              <span>Member ID</span>
              <input
                type="text"
                className="form-control"
                placeholder={useApiMode ? 'e.g. VE10025' : undefined}
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                required
              />
            </label>

            <label className={styles.field}>
              <span>Password</span>
              <div className="input-group">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={useApiMode ? 6 : undefined}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {error && <p className="text-danger">{error}</p>}
            <button type="submit" className="btn btn-green w-100" disabled={loading}>
              {loading ? 'Signing in...' : userId.trim() ? `Sign in as ${userId.trim()}` : 'Sign in'}
            </button>
          </form>

          {!useApiMode && (
            <div className={styles.balances}>
              <span>Starting demo balance (`VE10025`):</span>
              <strong>
                {demoUser.balances.VE} VEs · {demoUser.balances.SVE} SVEs · {demoUser.balances.TOKEN.toLocaleString('en-IN')} Tokens
              </strong>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default Login;
