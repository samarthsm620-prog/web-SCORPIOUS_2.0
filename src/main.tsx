import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import AppErrorBoundary from './components/dom/AppErrorBoundary';
import './styles.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('SCORPIOUS_2.0 root element not found');

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);
