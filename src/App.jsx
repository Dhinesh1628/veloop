import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import { lazy, Suspense } from 'react';
import NoGiveaway from './components/PageState/NoGiveaway';
import Giveaway from './pages/Giveaway/Giveaway';
import GiveawayDetail from './pages/GiveawayDetail/GiveawayDetail';
import NotFound from './pages/NotFound/NotFound';
import Login from './pages/Login/Login';
import Earn from './pages/Earn/Earn';
import Info from './pages/Info/Info';
import Draw from './pages/Draw/Draw';
import DemoBar from './components/DemoBar/DemoBar';
import { LoadingPage, ErrorPage } from './components/PageState/PageState';
import { useData } from './context/DataContext';
import { Wallet, Profile, MyParticipations } from './pages/Account/Account';
import { PrizesPage, WinnersPage } from './pages/Account/Browse';
import { useApiMode } from './services/api';

const TITLES = {
  '/prizes': 'Prizes', '/winners': 'Winners', '/wallet': 'Wallet', '/profile': 'Profile', '/my-participations': 'My participations',
  '/login': 'Log in', '/earn': 'Ways to earn', '/terms': 'Terms', '/privacy': 'Privacy', '/support': 'Support',
};

// only admins need this, so visitors don't download it
const AdminApp = lazy(() => import('./admin/AdminApp'));

function App() {
  const { pathname, hash } = useLocation();
  const { giveaway, prizes, nextStartDate, loading, error, reload } = useData();

  useEffect(() => {
    if (hash) {
      try {
        document.querySelector(hash)?.scrollIntoView();
      } catch {
        // Ignore invalid CSS selector hashes in URL
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, Boolean(giveaway)]);

  // each tab and bookmark gets its own name; the admin portal sets its own
  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    const slug = pathname.match(/^\/(?:giveaway|prizes)\/([^/]+)/)?.[1];
    const name = TITLES[pathname] || prizes?.find((p) => p.slug === slug)?.name || 'Giveaways';
    document.title = `${name} | VELOOP Rewards`;
  }, [pathname, prizes]);

  // the admin portal has its own layout: no customer navigation, footer or demo bar
  if (pathname === '/admin/login') return <Login key="admin" admin />;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense fallback={<LoadingPage />}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
        </Routes>
      </Suspense>
    );
  }

  let page;
  // prizes is set once the data has arrived, even when there is no giveaway
  if (loading && !prizes) page = <LoadingPage />;
  else if (error && !prizes) page = <ErrorPage error={error} onRetry={reload} />;
  else {
    page = (
      <Routes>
        <Route path="/" element={giveaway ? <Giveaway /> : <NoGiveaway nextStart={nextStartDate} onStart={reload} />} />
        <Route path="/giveaway/:slug" element={giveaway ? <GiveawayDetail /> : <NoGiveaway nextStart={nextStartDate} onStart={reload} />} />
        <Route path="/prizes" element={<PrizesPage />} />
        <Route path="/prizes/:slug" element={giveaway ? <GiveawayDetail /> : <NoGiveaway nextStart={nextStartDate} onStart={reload} />} />
        <Route path="/winners" element={giveaway ? <WinnersPage /> : <NoGiveaway nextStart={nextStartDate} onStart={reload} />} />
        <Route path="/wallet" element={<Wallet />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/my-participations" element={<MyParticipations />} />
        <Route path="/login" element={<Login key="member" />} />
        <Route path="/draw/:id" element={<Draw />} />
        <Route path="/earn" element={<Earn />} />
        <Route path="/terms" element={<Info key="terms" page="terms" />} />
        <Route path="/privacy" element={<Info key="privacy" page="privacy" />} />
        <Route path="/support" element={<Info key="support" page="support" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    );
  }

  return (
    <>
      <Navbar />
      {page}
      <Footer />
      {!useApiMode && <DemoBar />}
    </>
  );
}

export default App;
