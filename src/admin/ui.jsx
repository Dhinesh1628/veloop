import { useCallback, useEffect, useRef, useState } from 'react';
import { adminRequest, getErrorMessage } from '../services/api';
import styles from './Admin.module.css';

export const date = (value) => (value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const number = (value) => Number(value || 0).toLocaleString('en-IN');

// Loads an admin endpoint and reloads it on demand. A slow old answer never replaces a newer one.
export function useAdmin(path) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const latest = useRef(0);
  const load = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await adminRequest(path);
      if (id === latest.current) setState({ data, error: '', loading: false });
    } catch (err) {
      if (id === latest.current) setState({ data: null, error: getErrorMessage(err), loading: false });
    }
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load };
}

// Runs one admin action and reports how it went.
export function useAction(after) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  async function run(path, method, body, done = 'Saved.') {
    setBusy(true);
    setNotice(null);
    try {
      const result = await adminRequest(path, method, body);
      setNotice({ ok: true, text: typeof done === 'function' ? done(result) : done });
      await after?.();
      return result;
    } catch (err) {
      setNotice({ ok: false, text: getErrorMessage(err) });
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, notice, run };
}

export function Notice({ notice }) {
  if (!notice) return null;
  return <p className={notice.ok ? styles.ok : styles.bad} role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>;
}

export function PageHead({ title, text, children }) {
  return (
    <div className={styles.head}>
      <div>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      <div className={styles.actions}>{children}</div>
    </div>
  );
}

export function Panel({ title, children }) {
  return (
    <section className={styles.panel}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

const TONE = {
  active: 'good', delivered: 'good', SUCCESS: 'good', confirmed: 'danger', published: 'good', verified: 'good',
  submitted: 'warn', processing: 'warn', upcoming: 'warn', MEDIUM: 'warn', open: 'warn', draft: 'warn', pending: 'warn',
  rejected: 'danger', blocked: 'danger', HIGH: 'danger', CRITICAL: 'danger', BLOCKED: 'danger', disqualified: 'danger',
};
export function Badge({ value }) {
  return <span className={`${styles.badge} ${styles[TONE[value]] || ''}`}>{value}</span>;
}

// columns: [heading, (row) => cell]
export function Table({ columns, rows, empty = 'Nothing to show yet.' }) {
  if (!rows?.length) return <p className={styles.empty}>{empty}</p>;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>{columns.map(([heading]) => <th key={heading} scope="col">{heading}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id || row.userId || i}>{columns.map(([heading, cell]) => <td key={heading}>{cell(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Loading and error states around a fetched page.
export function Loaded({ state, children }) {
  if (state.error) {
    return (
      <p className={styles.bad} role="alert">
        {state.error} <button type="button" className={styles.linkBtn} onClick={state.reload}>Try again</button>
      </p>
    );
  }
  if (!state.data) return <p className={styles.empty}>Loading...</p>;
  return children(state.data);
}

export function Pager({ data, page, setPage }) {
  const pages = Math.max(1, Math.ceil((data.total || 0) / (data.pageSize || 1)));
  return (
    <div className={styles.pager}>
      <span>{number(data.total)} total · page {page} of {pages}</span>
      <button type="button" className={styles.btn} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <button type="button" className={styles.btn} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}
