import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, apiUrl } from './api';

const today = () => new Date().toLocaleDateString('en-CA');

export default function Admin({ me, refresh }) {
  return me.admin ? <Dashboard me={me} refresh={refresh} /> : <Login me={me} refresh={refresh} />;
}

function Login({ me, refresh }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    try { await api('login', { body: { password } }); await refresh(); }
    catch (err) { setError(err.message); }
  };
  return (
    <main className="narrow">
      <h1>Admin login</h1>
      {me.locked && <p className="msg bad">Admin is locked. Set admin_password (10+ characters) in the .env file.</p>}
      {error && <p className="msg bad">{error}</p>}
      <form className="box" onSubmit={submit}>
        <label>Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button disabled={me.locked}>Log in</button>
      </form>
    </main>
  );
}

function Dashboard({ me, refresh }) {
  const blank = { name: '', email: '', course: '', type: 'completion', hours: '', issue_date: today() };
  const [form, setForm] = useState(blank);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const fail = e => setMsg({ text: e.message, bad: true });
  const load = useCallback(() => api('list', { params: { q: search } }).then(d => setRows(d.rows)).catch(fail), [search]);
  useEffect(() => { load(); }, [load]);

  const run = async fn => {
    setBusy(true);
    try { await fn(); await load(); } catch (e) { fail(e); }
    setBusy(false);
  };
  const create = e => {
    e.preventDefault();
    run(async () => {
      const d = await api('create', { body: form });
      setMsg({ text: 'Certificate created: ' + d.url });
      setForm(f => ({ ...f, name: '', email: '' }));
    });
  };
  const bulk = e => {
    e.preventDefault();
    const el = e.target;
    run(async () => {
      const csv = await el.elements.csv.files[0].text();
      const d = await api('bulk', { body: { csv } });
      setMsg({ text: `${d.made} certificates created.` + (d.errors.length ? ' Skipped ' + d.errors.join('; ') : ''), bad: d.errors.length > 0 });
      el.reset();
    });
  };
  const toggle = r => {
    if (!r.revoked && !window.confirm(`Revoke the certificate of ${r.name}?`)) return;
    run(() => api('toggle', { body: { id: r.id } }));
  };
  const logout = async () => { await api('logout', { body: {} }).catch(fail); await refresh(); };
  const field = (key, label, props = {}) => (
    <label>{label}<input value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} {...props} /></label>
  );

  return (
    <main>
      <div className="bar">
        <h1>Certificates</h1>
        <span className="actions">
          <a className="btn alt" href={apiUrl('export')}>Export all (CSV)</a>
          <button className="alt" onClick={logout}>Log out</button>
        </span>
      </div>
      {msg && <p className={'msg' + (msg.bad ? ' bad' : '')}>{msg.text}</p>}

      <form className="box" onSubmit={create}>
        <h2>New certificate</h2>
        <div className="grid">
          {field('name', 'Student name', { required: true, maxLength: 60 })}
          {field('email', 'Email (optional, never shown publicly)', { type: 'email' })}
          {field('course', 'Course / program', { required: true, maxLength: 100 })}
          <label>Type
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
              {Object.entries(me.site.types).map(([k, t]) => <option key={k} value={k}>{t[0]}</option>)}
            </select>
          </label>
          {field('hours', 'Duration (optional)', { maxLength: 40, placeholder: '40 hours / 3 months' })}
          {field('issue_date', 'Issue date', { type: 'date', required: true })}
        </div>
        <div><button disabled={busy}>Create certificate</button></div>
      </form>

      <form className="box" onSubmit={bulk}>
        <h2>Bulk create from CSV</h2>
        <label>Columns: name, course, email, type, hours, issue_date (only name and course are required)
          <input type="file" name="csv" accept=".csv" required />
        </label>
        <div><button disabled={busy}>Upload and create</button></div>
      </form>

      <div className="box"><label>Search<input value={search} onChange={e => setSearch(e.target.value)} placeholder="name, course, email or number" /></label></div>

      <div className="table"><table>
        <thead><tr><th>Number</th><th>Name</th><th>Course</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id}>
              <td><Link to={'/' + r.id}>{r.id}</Link></td>
              <td>{r.name}</td><td>{r.course}</td><td>{r.issue_date}</td>
              <td>{r.revoked ? 'Revoked' : 'Valid'}</td>
              <td><button className={'small-btn ' + (r.revoked ? 'alt' : 'danger')} disabled={busy} onClick={() => toggle(r)}>{r.revoked ? 'Restore' : 'Revoke'}</button></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan="6">No certificates yet.</td></tr>}
        </tbody>
      </table></div>
    </main>
  );
}
