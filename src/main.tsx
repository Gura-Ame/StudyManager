import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/themes/base.css';
import '@/locales/i18n';
import { registerErrorCardModule } from '@/modules/error-cards/schema';
import { registerHandoutModule } from '@/modules/handouts/schema';
import { registerVocabModule } from '@/modules/vocab/schema';
import { registerDashboardWidgets } from '@/widgets/registerWidgets';
import { App } from './App';

// Register declarative modules and homepage widgets before rendering
registerErrorCardModule();
registerHandoutModule();
registerVocabModule();
registerDashboardWidgets();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
