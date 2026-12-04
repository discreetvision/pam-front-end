import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import WorkspaceErrorBoundary from './components/WorkspaceErrorBoundary';
import './styles/index.css';
import './styles/product-theme.css';
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode>
    <WorkspaceErrorBoundary>
      <App />
    </WorkspaceErrorBoundary>
  </React.StrictMode>);
