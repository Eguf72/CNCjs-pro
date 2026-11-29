import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const el = document.getElementById('root');
if (!el) throw new Error('Root-Element #root nicht gefunden.');
createRoot(el).render(<App />);
