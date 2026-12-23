import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getErrorMessage, useApiMode } from '../../services/api';
import { DEMO_PASSWORD } from '../../services/mockAuth';
import styles from './Login.module.css';

const DEMO_ACCOUNTS = [
  { id: 'VE10025', label: 'Member' },
  { id: 'VE20001', label: 'Low balance' },
];
const ADMIN_ACCOUNTS = [{ id: 'VE90001', label: 'Admin' }];

const EMPTY = { identifier: '', name: '', email: '', phone: '', password: '', confirm: '' };

// returns a message per field that isn't acceptable yet
function validate(form, signup, accepted) {
  if (!signup) return {};
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) errors.email = 'Enter a valid email address.';
  if (!/^[6-9]\d{9}$/.test(form.phone)) errors.phone = 'Enter a 10 digit mobile number.';
  if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    errors.password = 'Use at least 8 characters with a letter and a number.';
  }
  if (form.confirm !== form.password) errors.confirm = 'Passwords do not match.';
  if (!accepted) errors.accepted = 'Please confirm to continue.';
  return errors;
}

// Members and admins sign in on separate pages; each page refuses the other kind of account.
function Login({ admin = false }) {
  const { user, login, register, logout } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const signup = !admin && params.get('signup') === '1';
  const next = params.get('next');
  // only ever return to a page on this site
  const target = next && /^\/(?!\/)/.test(next) ? next : null;

  const [form, setForm] = useState(EMPTY);
  const [remember, setRemember] = useState(true);
  const [accepted, setAccepted] = useState(false);
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // already signed in: nothing to do here
  if (user && !loading) return <Navigate to={user.role === 'admin' ? '/admin' : admin ? '/admin' : target || '/'} replace />;

  const set = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value });
    setErrors({ ...errors, [field]: undefined });
    setError('');
  };

  function switchMode(toSignup) {
    const query = new URLSearchParams(params);
    if (toSignup) query.set('signup', '1');
    else query.delete('signup');
    setParams(query, { replace: true });
    setForm(EMPTY);
    setErrors({});
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form, signup, accepted);
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setError('');
    try {
      const authed = signup
        ? await register({ name: form.name, email: form.email, phone: form.phone, password: form.password, acceptTerms: accepted })
        : await login(form.identifier, form.password, remember);
      if (!signup && (authed?.role === 'admin') !== admin) {
        await logout();
        setError(admin ? 'This is not an admin account. Use the member log in.' : 'This is an admin account. Use the admin sign-in page.');
        setLoading(false);
        return;
      }
      navigate(admin ? (target?.startsWith('/admin') ? target : '/admin') : target || '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  }

  const field = (name, label, props) => (
    <div className={styles.field}>
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        className={`form-control ${errors[name] ? 'is-invalid' : ''}`}
        value={form[name]}
        onChange={set(name)}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        required
        {...props}
      />
      {errors[name] && <p id={`${name}-error`} className={styles.fieldError}>{errors[name]}</p>}
    </div>
  );

  return (
    <main className="container section">
      <div className={styles.wrap}>
        <Link to="/" className={styles.back}>
          <ArrowLeft size={16} /> Back to giveaways
        </Link>

        <div className={styles.card}>
          <div className={styles.badge}>
            <ShieldCheck size={16} /> {admin ? 'VELOOP Rewards Staff' : 'VELOOP Rewards Account'}
          </div>
          <h1 className={styles.title}>{admin ? 'Admin sign in' : signup ? 'Create your account' : 'Welcome back'}</h1>
          <p className={styles.subtitle}>
            {admin ? 'For staff who manage giveaways, claims and members.' : signup ? 'Join VELOOP Rewards to enter giveaways.' : 'Log in with your member ID or email.'}
          </p>

          {!admin && (
            <div className={styles.modes} role="group" aria-label="Log in or create an account">
              <button type="button" aria-pressed={!signup} onClick={() => switchMode(false)}>Log in</button>
              <button type="button" aria-pressed={signup} onClick={() => switchMode(true)}>Create account</button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate={signup}>
            {signup ? (
              <>
                {field('name', 'Full name', { autoComplete: 'name' })}
                {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
                {field('phone', 'Mobile number', { type: 'tel', inputMode: 'numeric', maxLength: 10, autoComplete: 'tel-national' })}
              </>
            ) : (
              field('identifier', admin ? 'Admin ID' : 'Member ID or email', { autoComplete: 'username' })
            )}
            {field('password', 'Password', { type: show ? 'text' : 'password', autoComplete: signup ? 'new-password' : 'current-password' })}
            {signup && field('confirm', 'Confirm password', { type: show ? 'text' : 'password', autoComplete: 'new-password' })}

            <div className={styles.options}>
              <button type="button" className={styles.link} onClick={() => setShow(!show)} aria-pressed={show}>
                {show ? <EyeOff size={15} /> : <Eye size={15} />} {show ? 'Hide password' : 'Show password'}
              </button>
              {!signup && !admin && <Link to="/support">Forgot password?</Link>}
            </div>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={signup ? accepted : remember}
                onChange={(e) => (signup ? setAccepted(e.target.checked) : setRemember(e.target.checked))}
              />
              <span>
                {signup ? (
                  <>I am 18 or older and accept the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy policy</Link>.</>
                ) : (
                  'Keep me signed in'
                )}
              </span>
            </label>
            {errors.accepted && <p className={styles.fieldError}>{errors.accepted}</p>}

            {error && <p className="alert alert-danger py-2" role="alert">{error}</p>}
            <button type="submit" className="btn btn-green w-100" disabled={loading}>
              {loading ? (signup ? 'Creating account...' : 'Logging in...') : signup ? 'Create account' : 'Log in'}
            </button>
          </form>

          {!useApiMode && (
            <div className={styles.demo}>
              <p>Prototype: accounts are saved only in this browser. Don't use a real password.</p>
              {!signup && (
                <div role="group" aria-label="Fill in a demo account">
                  <span>Try a demo account:</span>
                  {(admin ? ADMIN_ACCOUNTS : DEMO_ACCOUNTS).map((account) => (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => { setForm({ ...EMPTY, identifier: account.id, password: DEMO_PASSWORD }); setError(''); }}
                    >
                      {account.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default Login;
