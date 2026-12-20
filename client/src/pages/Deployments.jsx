import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { EmptyState, ErrorBanner, Modal, Spinner, StatusBadge, STATUS_LABEL, fmtDate, fmtDuration } from '../components/ui';

// Mirrors the server-side state machine so the UI only offers valid actions.
const NEXT = {
  pending: [['in_progress', 'Start'], ['failed', 'Mark failed']],
  in_progress: [['success', 'Mark success'], ['failed', 'Mark failed']],
  success: [['rolled_back', 'Roll back']],
  failed: [],
  rolled_back: [],
};

function DeploymentForm({ services, onSaved, onCancel }) {
  const [form, setForm] = useState({ service: services[0]?._id || '', version: '', environment: 'staging', notes: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/deployments', form);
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
      <label>
        Service
        <select value={form.service} onChange={set('service')} required>
          {services.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
      </label>
      <label>Version<input value={form.version} onChange={set('version')} placeholder="v1.4.2" required autoFocus /></label>
      <label>
        Environment
        <select value={form.environment} onChange={set('environment')}>
          <option value="dev">dev</option>
          <option value="staging">staging</option>
          <option value="production">production</option>
        </select>
      </label>
      <label>Notes<textarea rows={3} value={form.notes} onChange={set('notes')} maxLength={1000} /></label>
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Log deployment'}</button>
      </div>
    </form>
  );
}

export default function Deployments() {
  const [services, setServices] = useState([]);
  const [result, setResult] = useState(null);
  const [filters, setFilters] = useState({ service: '', environment: '', status: '', page: 1 });
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.get('/services').then((r) => setServices(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  const load = useCallback(() => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== '' && v != null)).toString();
    api.get(`/deployments?${qs}`).then(setResult).catch((e) => setError(errorMessage(e)));
  }, [filters]);
  useEffect(load, [load]);

  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value, page: 1 }));

  const transition = async (id, status) => {
    setError('');
    try {
      await api.patch(`/deployments/${id}/status`, { status });
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this deployment record?')) return;
    try {
      await api.del(`/deployments/${id}`);
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const noServices = services.length === 0;

  return (
    <>
      <header className="page-head">
        <div><h1>Deployments</h1><p className="muted">Every release, with its outcome.</p></div>
        <button className="btn btn-primary" disabled={noServices} onClick={() => setCreating(true)}>Log deployment</button>
      </header>
      <ErrorBanner message={error} onClose={() => setError('')} />

      {noServices ? (
        <div className="card">
          <EmptyState title="Create a service first" hint="Deployments belong to a service." action={<Link className="btn btn-primary" to="/services">Go to services</Link>} />
        </div>
      ) : (
        <>
          <div className="filters">
            <select value={filters.service} onChange={setFilter('service')} aria-label="Filter by service">
              <option value="">All services</option>
              {services.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <select value={filters.environment} onChange={setFilter('environment')} aria-label="Filter by environment">
              <option value="">All environments</option>
              <option value="dev">dev</option>
              <option value="staging">staging</option>
              <option value="production">production</option>
            </select>
            <select value={filters.status} onChange={setFilter('status')} aria-label="Filter by status">
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>

          {!result ? <Spinner /> : result.data.length === 0 ? (
            <div className="card"><EmptyState title="No deployments match" hint="Adjust the filters or log a new deployment." /></div>
          ) : (
            <div className="card table-wrap">
              <table>
                <thead>
                  <tr><th>Service</th><th>Version</th><th>Env</th><th>Status</th><th>Created</th><th>Duration</th><th /></tr>
                </thead>
                <tbody>
                  {result.data.map((d) => (
                    <tr key={d._id}>
                      <td><strong>{d.service?.name || 'Deleted service'}</strong></td>
                      <td><code>{d.version}</code></td>
                      <td><span className="env">{d.environment}</span></td>
                      <td><StatusBadge status={d.status} /></td>
                      <td className="small">{fmtDate(d.createdAt)}</td>
                      <td className="small">{fmtDuration(d.durationMs)}</td>
                      <td className="row-actions">
                        {NEXT[d.status].map(([s, label]) => (
                          <button key={s} className={`btn btn-sm ${s === 'failed' || s === 'rolled_back' ? 'btn-danger' : 'btn-primary'}`} onClick={() => transition(d._id, s)}>{label}</button>
                        ))}
                        <button className="btn btn-sm btn-ghost" onClick={() => remove(d._id)} aria-label="Delete deployment">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <footer className="pager">
                <span className="muted small">{result.meta.total} total · page {result.meta.page} of {Math.max(result.meta.pages, 1)}</span>
                <div>
                  <button className="btn btn-sm btn-ghost" disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>Prev</button>
                  <button className="btn btn-sm btn-ghost" disabled={filters.page >= result.meta.pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Next</button>
                </div>
              </footer>
            </div>
          )}
        </>
      )}

      {creating && (
        <Modal title="Log deployment" onClose={() => setCreating(false)}>
          <DeploymentForm services={services} onCancel={() => setCreating(false)} onSaved={() => { setCreating(false); load(); }} />
        </Modal>
      )}
    </>
  );
}
