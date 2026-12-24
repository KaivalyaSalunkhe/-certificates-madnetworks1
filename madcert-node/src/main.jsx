import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api';
import Certificate from './Certificate';
import Admin from './Admin';
import { DEMO_CERTS } from './demoData';
import './style.css';

function DemoNote() {
  return (
    <main className="narrow">
      <h1>Demo version</h1>
      <p>The admin panel is available in the full version. Open a sample certificate:</p>
      <ul>{DEMO_CERTS.map(c => <li key={c.id}><a href={'/' + c.id}>{c.name} - {c.course}</a></li>)}</ul>
    </main>
  );
}

function App() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(() => api('me').then(setMe).catch(e => setError(e.message)), []);
  useEffect(() => { refresh(); }, [refresh]);

  if (error) return <main className="narrow"><p className="msg bad">{error}</p></main>;
  if (!me) return <main className="narrow">Loading…</main>;
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <header className="top">
        <a className="brand" href={me.site.website}>{me.site.company}</a>
      </header>
      <Routes>
        <Route path="/" element={<Navigate to={import.meta.env.VITE_DEMO ? '/' + DEMO_CERTS[0].id : '/admin'} replace />} />
        <Route path="/admin" element={import.meta.env.VITE_DEMO ? <DemoNote /> : <Admin me={me} refresh={refresh} />} />
        <Route path="/:id" element={<Certificate site={me.site} />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<App />);
