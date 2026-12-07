import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { ToastProvider } from './components/Toast.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { PipelinePage } from './pages/PipelinePage.tsx';
import { PortalPage } from './pages/PortalPage.tsx';
import { PublicWebsite } from './pages/PublicWebsite.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<PublicWebsite />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="/leads/:id" element={<PipelinePage />} />
            <Route path="/portal/:token" element={<PortalPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <SpeedInsights />
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
