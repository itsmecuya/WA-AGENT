import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/manrope';
import '@fontsource-variable/jetbrains-mono';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    fullScreen
    title="Aplikasi mengalami kendala tampilan"
    description="Terjadi kesalahan tak terduga saat merender antarmuka. Data dan sesi WhatsApp Anda tetap aman."
    retryLabel="Muat Ulang Tampilan"
  >
    <App />
  </ErrorBoundary>
);
