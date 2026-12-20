import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { ErrorBanner, Spinner, STATUS_LABEL } from '../components/ui';

// Fill missing days so the chart always shows a continuous 30-day window.
function fillDays(points) {
  const map = new Map(points.map((p) => [p.date, p.count]));
  const out = [];
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push({ date: key, count: map.get(key) || 0 });
  }
  return out;
}

function BarChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const w = 600;
  const h = 140;
  const bw = w / data.length;
  return (
    <svg viewBox={`0 0 ${w} ${h + 20}`} className="chart" role="img" aria-label="Deployments per day, last 30 days">
      {data.map((d, i) => {
        const bh = (d.count / max) * h;
        return (
          <g key={d.date}>
            <rect x={i * bw + 2} y={h - bh} width={bw - 4} height={Math.max(bh, 2)} rx="3" className={d.count ? 'bar' : 'bar bar-empty'}>
              <title>{`${d.date}: ${d.count} deployment(s)`}</title>
            </rect>
          </g>
        );
      })}
      <text x="0" y={h + 16} className="axis">{data[0].date}</text>
      <text x={w} y={h + 16} className="axis" textAnchor="end">{data[data.length - 1].date}</text>
    </svg>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/deployments/stats').then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!stats) return <Spinner />;

  const empty = stats.totalDeployments === 0;

  return (
    <>
      <header className="page-head">
        <div><h1>Dashboard</h1><p className="muted">Release health at a glance.</p></div>
        <Link className="btn btn-primary" to="/deployments">Log a deployment</Link>
      </header>

      <section className="grid stats">
        <div className="card stat"><span className="muted">Services</span><strong>{stats.services}</strong></div>
        <div className="card stat"><span className="muted">Deployments</span><strong>{stats.totalDeployments}</strong></div>
        <div className="card stat">
          <span className="muted">Success rate</span>
          <strong>{stats.successRate == null ? '—' : `${stats.successRate}%`}</strong>
        </div>
        <div className="card stat"><span className="muted">In progress</span><strong>{stats.byStatus.in_progress || 0}</strong></div>
      </section>

      {empty ? (
        <div className="card empty">
          <h3>No deployments yet</h3>
          <p className="muted">Add a service, then log your first deployment to see trends here.</p>
          <Link className="btn btn-primary" to="/services">Add a service</Link>
        </div>
      ) : (
        <section className="grid two">
          <div className="card">
            <h3>Last 30 days</h3>
            <BarChart data={fillDays(stats.last30Days)} />
          </div>
          <div className="card">
            <h3>By status</h3>
            <ul className="breakdown">
              {Object.entries(STATUS_LABEL).map(([key, label]) => (
                <li key={key}><span className={`badge badge-${key}`}>{label}</span><strong>{stats.byStatus[key] || 0}</strong></li>
              ))}
            </ul>
            <h3>By environment</h3>
            <ul className="breakdown">
              {['dev', 'staging', 'production'].map((env) => (
                <li key={env}><span className="env">{env}</span><strong>{stats.byEnvironment[env] || 0}</strong></li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
