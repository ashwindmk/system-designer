import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createContainer } from './di/container';
import './ui/app.css';
import { EditorScreen } from './ui/editor/EditorScreen';
import { LIGHT_PALETTE } from './ui/shapes/palette';
import { createBrowserMeasure } from './ui/shapes/text';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const { editor } = createContainer();

createRoot(root).render(
  <StrictMode>
    <EditorScreen
      editor={editor}
      diagramKey="only"
      palette={LIGHT_PALETTE}
      measure={createBrowserMeasure()}
    />
  </StrictMode>,
);
