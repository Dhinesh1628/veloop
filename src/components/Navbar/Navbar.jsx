import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, ReceiptText, Ticket, Wallet, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import Modal from '../Modal/Modal';
import { getErrorMessage } from '../../services/api';
import { formatFee, formatNumber, maskUserId } from '../../utils/helpers';
import styles from './Navbar.module.css';

const SECTIONS = [
  { id: 'prizes', label: 'Prizes' },
  { id: 'winners', label: 'Winners' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'faq', label: 'FAQ' },
];
// the menu: pages have their own address, the rest are parts of the home page
const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/prizes', label: 'Prizes', id: 'prizes' },
  { to: '/winners', label: 'Winners', id: 'winners' },
  { to: '/#how-it-works', label: 'How it works', id: 'how-it-works' },
  { to: '/#faq', label: 'FAQ', id: 'faq' },
  { to: '/wallet', label: 'Wallet', member: true },
  { to: '/profile', label: 'Profile', member: true },
];

// Which home page section is being read, so the matching link can be marked.
function useActiveSection(enabled) {
  const [active, setActive] = useState('');
  useEffect(() => {
    if (!enabled) {
      setActive('');
      return undefined;
    }
    function update() {
      const line = window.innerHeight * 0.35;
      let current = '';
      let nearest = -Infinity;
      // the section whose top passed the line most recently, whatever order the menu lists them in
      for (const { id } of SECTIONS) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top <= line && top > nearest) {
          current = id;
          nearest = top;
        }
      }
      setActive(current);
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [enabled]);
  return active;
}

function Navbar() {
  const [open, setOpen] = useState(null); // 'wallet' | 'profile' | 'nav'
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const { user, joined, logout, getHistory } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const active = useActiveSection(pathname === '/');
  const headerRef = useRef(null);

  const toggle = (name) => setOpen((prev) => (prev === name ? null : name));
  const close = () => setOpen(null);

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(e) {
      if (!headerRef.current?.contains(e.target)) setOpen(null);
    }
    function onKey(e) {
      if (e.key !== 'Escape') return;
      headerRef.current?.querySelector('[aria-expanded="true"]')?.focus();
      setOpen(null);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function openHistory() {
    close();
    setHistoryOpen(true);
    setLoadingHistory(true);
    setHistoryError('');
    try {
      setHistory(await getHistory());
    } catch (err) {
      setHistoryError(getErrorMessage(err));
    } finally {
      setLoadingHistory(false);
    }
  }

  const balances = [
    ['VEs', user?.balances?.VE ?? 0],
    ['SVEs', user?.balances?.SVE ?? 0],
    ['Tokens', user?.balances?.TOKEN ?? 0],
  ];

  return (
    <header className={styles.navbar} ref={headerRef}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.logo} onClick={() => window.scrollTo(0, 0)}>
          <img className={styles.mark} src="/logo-mark.png" alt="" width="32" height="32" />
          <span>veloop</span>
          <span className={styles.logoLight}>Rewards</span>
        </Link>

        <nav id="primary-nav" className={`${styles.links} ${open === 'nav' ? styles.show : ''}`} aria-label="Primary">
          {LINKS.filter((l) => !l.member || (user && user.role !== 'admin')).map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={close}
              aria-current={(pathname === '/' ? l.id && active === l.id : pathname === l.to) ? 'true' : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className={styles.right}>
          {user ? (
            <>
              {user.role === 'admin' ? (
                <Link className="btn btn-outline-green btn-sm" to="/admin" onClick={close}>Admin portal</Link>
              ) : (
              <div className={styles.menuWrap}>
                <button type="button" className={styles.wallet} onClick={() => toggle('wallet')} aria-expanded={open === 'wallet'}>
                  <Wallet size={16} aria-hidden="true" />
                  <span key={user.balances?.VE} className={styles.amount}>{formatNumber(user.balances?.VE ?? 0)}</span>
                  <span className={styles.unit}>VEs</span>
                </button>
                {open === 'wallet' && (
                  <div className={styles.menu} role="dialog" aria-label="Your reward balances">
                    <p className={styles.menuTitle}>Your wallet</p>
                    {balances.map(([label, value]) => (
                      <div key={label} className={styles.balanceRow}>
                        <span>{label}</span>
                        <strong>{formatNumber(value)}</strong>
                      </div>
                    ))}
                    <button type="button" className={styles.item} onClick={openHistory}>
                      <ReceiptText size={16} /> Entry receipts
                    </button>
                  </div>
                )}
              </div>
              )}

              <div className={styles.menuWrap}>
                <button
                  type="button"
                  className={styles.profile}
                  onClick={() => toggle('profile')}
                  aria-expanded={open === 'profile'}
                  aria-label="Account menu"
                >
                  <span className={styles.avatar}>{(user.name || user.id || 'V').charAt(0).toUpperCase()}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
                {open === 'profile' && (
                  <div className={styles.menu}>
                    <p className={styles.menuTitle}>{user.name}</p>
                    <p className={styles.menuSub}>{maskUserId(user.id)}</p>
                    {user.role !== 'admin' && (
                      <>
                        <Link className={styles.item} to="/my-participations" onClick={close}>
                          <Ticket size={16} /> My entries ({joined.length})
                        </Link>
                        <button type="button" className={styles.item} onClick={openHistory}>
                          <ReceiptText size={16} /> Entry receipts
                        </button>
                      </>
                    )}
                    <button type="button" className={styles.item} onClick={() => { close(); logout(); }}>
                      <LogOut size={16} /> Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button type="button" className="btn btn-green btn-sm" onClick={() => { close(); navigate('/login'); }}>
              Log in
            </button>
          )}
          <button
            type="button"
            className={styles.menuBtn}
            onClick={() => toggle('nav')}
            aria-label="Toggle menu"
            aria-expanded={open === 'nav'}
            aria-controls="primary-nav"
          >
            {open === 'nav' ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {historyOpen && (
        <Modal title="Entry receipts" onClose={() => setHistoryOpen(false)}>
          {loadingHistory ? (
            <p className="text-muted mb-0">Loading receipts...</p>
          ) : historyError ? (
            <p className="text-danger mb-0" role="alert">{historyError}</p>
          ) : history.length === 0 ? (
            <p className="text-muted mb-0">No entries recorded yet. Join a prize to see your receipts here.</p>
          ) : (
            <div className={styles.historyList}>
              {history.map((item) => (
                <div key={item.id} className={styles.historyItem}>
                  <div>
                    <strong>{item.prizeName}</strong>
                    <small>{item.giveawayTitle} · {new Date(item.createdAt).toLocaleDateString('en-IN')}</small>
                  </div>
                  <div className={styles.historyAmount}>
                    <strong>-{formatFee(item.amount, item.currency)}</strong>
                    <small>Bal: {item.balanceAfter != null ? item.balanceAfter.toLocaleString('en-IN') : '-'}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </header>
  );
}

export default Navbar;
