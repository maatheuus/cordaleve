import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { AppErrorBoundary } from './presentation/components/layout/AppErrorBoundary';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
