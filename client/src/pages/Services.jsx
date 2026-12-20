import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { EmptyState, ErrorBanner, Modal, Spinner } from '../components/ui';

const BLANK = { name: '', description: '', repoUrl: '', tier: 'standard' };

function ServiceForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState({ ...BLANK, ...initial });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = { name: form.name, description: form.description, repoUrl: form.repoUrl, tier: form.tier };
      if (initial?._id) await api.put(`/services/${initial._id}`, payload);
      else await api.post('/services', payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="form" noValidate>
      <ErrorBanner message={error} />
      <label>Name<input value={form.name} onChange={set('name')} placeholder="payments-api" required autoFocus /></label>
      <label>Description<textarea rows={3} value={form.description} onChange={set('description')} maxLength={500} /></label>
      <label>Repository URL<input type="url" value={form.repoUrl} onChange={set('repoUrl')} placeholder="https://github.com/org/repo" /></label>
      <label>
        Tier
        <select value={form.tier} onChange={set('tier')}>
          <option value="critical">Critical</option>
          <option value="standard">Standard</option>
          <option value="experimental">Experimental</option>
        </select>
      </label>
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save service'}</button>
      </div>
    </form>
  );
}

export default function Services() {
  const [services, setServices] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, service = edit

  const load = useCallback(() => {
    api.get('/services').then((r) => setServices(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  const remove = async (svc) => {
    if (!window.confirm(`Delete "${svc.name}" and all of its deployments? This cannot be undone.`)) return;
    try {
      await api.del(`/services/${svc._id}`);
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const onSaved = () => { setEditing(null); load(); };

  return (
    <>
      <header className="page-head">
        <div><h1>Services</h1><p className="muted">The systems you ship.</p></div>
        <button className="btn btn-primary" onClick={() => setEditing({})}>New service</button>
      </header>
      <ErrorBanner message={error} onClose={() => setError('')} />
      {!services ? <Spinner /> : services.length === 0 ? (
        <div className="card">
          <EmptyState title="No services yet" hint="Create your first service to start logging deployments." action={<button className="btn btn-primary" onClick={() => setEditing({})}>New service</button>} />
        </div>
      ) : (
        <div className="grid cards">
          {services.map((s) => (
            <article key={s._id} className="card service">
              <div className="row between">
                <h3>{s.name}</h3>
                <span className={`tier tier-${s.tier}`}>{s.tier}</span>
              </div>
              <p className="muted">{s.description || 'No description'}</p>
              {s.repoUrl && <a href={s.repoUrl} target="_blank" rel="noreferrer noopener" className="small">{s.repoUrl}</a>}
              <div className="actions">
                <button className="btn btn-ghost" onClick={() => setEditing(s)}>Edit</button>
                <button className="btn btn-danger" onClick={() => remove(s)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <Modal title={editing._id ? 'Edit service' : 'New service'} onClose={() => setEditing(null)}>
          <ServiceForm initial={editing} onSaved={onSaved} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </>
  );
}
