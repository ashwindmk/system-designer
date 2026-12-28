import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createContainer } from './di/container';
import { App } from './ui/App';
import './ui/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const container = createContainer();
const { editor, library } = container;

// Asked after the first edit, when there is something worth keeping: Firefox shows a prompt.
const stopWaiting = editor.onContentChange(() => {
  stopWaiting();
  void navigator.storage?.persist();
});

await library.start();

createRoot(root).render(
  <StrictMode>
    <App {...container} />
  </StrictMode>,
);
