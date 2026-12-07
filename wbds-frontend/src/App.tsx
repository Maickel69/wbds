import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider } from './context/SessionContext';
import { LayoutShell } from './components/layout/LayoutShell';
import { LandingPage } from './pages/LandingPage';
import { VestidorPage } from './pages/VestidorPage';
import { FeedPage } from './pages/FeedPage';
import { ThreadDetailPage } from './pages/ThreadDetailPage';
import { ThermometerPage } from './pages/ThermometerPage';
import { ExplorePage } from './pages/ExplorePage';
import { VaultPage } from './pages/VaultPage';
import { TribunalPage } from './pages/TribunalPage';
import { AdminPage } from './pages/AdminPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <SessionProvider>
        <LayoutShell>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/bienvenida" element={<LandingPage />} />
            <Route path="/disfraz" element={<VestidorPage />} />
            <Route path="/muro" element={<FeedPage />} />
            <Route path="/inicio" element={<FeedPage />} />
            <Route path="/hilo/:id" element={<ThreadDetailPage />} />
            <Route path="/termometro" element={<ThermometerPage />} />
            <Route path="/picante" element={<ThermometerPage />} />
            <Route path="/explorar" element={<ExplorePage />} />
            <Route path="/baul" element={<VaultPage />} />
            <Route path="/tribunal" element={<TribunalPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </LayoutShell>
      </SessionProvider>
    </BrowserRouter>
  );
};

export default App;
