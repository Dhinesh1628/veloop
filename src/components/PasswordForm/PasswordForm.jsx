import { useState } from 'react';
import { changePassword, getErrorMessage, useApiMode } from '../../services/api';

// Only with a backend: sample accounts live in this browser.
function PasswordForm({ inputClass = 'form-control', buttonClass = 'btn btn-green', formClass = 'd-grid gap-2' }) {
  const [form, setForm] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  if (!useApiMode) return null;

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      await changePassword(form.current, form.next);
      setForm({ current: '', next: '' });
      setResult({ ok: true, text: 'Password changed. Other devices have been signed out.' });
    } catch (err) {
      setResult({ ok: false, text: getErrorMessage(err) });
    }
    setBusy(false);
  }

  const field = (name, label, props) => (
    <label className="d-grid gap-1">
      {label}
      <input type="password" className={inputClass} value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required {...props} />
    </label>
  );

  return (
    <form onSubmit={save} className={formClass}>
      {field('current', 'Current password', { autoComplete: 'current-password' })}
      {field('next', 'New password (8+ characters, a letter and a number)', { autoComplete: 'new-password', minLength: 8 })}
      <button type="submit" className={buttonClass} disabled={busy}>Change password</button>
      {result && <p className={result.ok ? 'text-success' : 'text-danger'} role="status">{result.text}</p>}
    </form>
  );
}

export default PasswordForm;
