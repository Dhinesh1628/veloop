import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import Giveaway from './pages/Giveaway/Giveaway';
import GiveawayDetail from './pages/GiveawayDetail/GiveawayDetail';
import NotFound from './pages/NotFound/NotFound';
import Login from './pages/Login/Login';
import Admin from './pages/Admin/Admin';
import Earn from './pages/Earn/Earn';
import Info from './pages/Info/Info';
import DemoBar from './components/DemoBar/DemoBar';
import { LoadingPage, ErrorPage } from './components/PageState/PageState';
import { useData } from './context/DataContext';
import { useApiMode } from './services/api';

function App() {
  const { pathname, hash } = useLocation();
  const { giveaway, loading, error, reload } = useData();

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

  let page;
  if (loading && !giveaway) page = <LoadingPage />;
  else if (error && !giveaway) page = <ErrorPage error={error} onRetry={reload} />;
  else {
    page = (
      <Routes>
        <Route path="/" element={<Giveaway />} />
        <Route path="/giveaway/:slug" element={<GiveawayDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<Admin />} />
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
