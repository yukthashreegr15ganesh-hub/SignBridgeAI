import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SettingsProvider } from './hooks/useSettings.jsx';
import { TextBuilderProvider } from './hooks/useTextBuilder.jsx';
import { apiClient } from './services/apiClient.js';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';

import LandingPage from './pages/LandingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LiveStudioPage from './pages/LiveStudioPage.jsx';
import ImageRecognitionPage from './pages/ImageRecognitionPage.jsx';
import TextBuilderPage from './pages/TextBuilderPage.jsx';
import LearningCentrePage from './pages/LearningCentrePage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import AboutModelPage from './pages/AboutModelPage.jsx';

export function AppLayout() {
  const [backendStatus, setBackendStatus] = useState('checking');

  useEffect(() => {
    let active = true;
    apiClient
      .getHealth()
      .then(() => {
        if (active) setBackendStatus('healthy');
      })
      .catch(() => {
        if (active) setBackendStatus('offline');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar backendStatus={backendStatus} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/studio" element={<LiveStudioPage />} />
          <Route path="/upload" element={<ImageRecognitionPage />} />
          <Route path="/text-builder" element={<TextBuilderPage />} />
          <Route path="/learning" element={<LearningCentrePage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/about" element={<AboutModelPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <TextBuilderProvider>
        <AppLayout />
      </TextBuilderProvider>
    </SettingsProvider>
  );
}
