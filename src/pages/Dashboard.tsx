import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useLive } from '../lib/useLive';

type Stats = {
  total_projects: number;
  active_users: number;
  pending_submissions: number;
  pending_requests: number;
  uploads_per_month: { month: string; uploads: number }[];
  most_viewed: { id: string; title: string; views: number }[];
};

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The last 6 months, with 0 for months that had no uploads
function lastSixMonths(data: Stats['uploads_per_month']) {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const found = data.find((m) => m.month.slice(0, 7) === key);
    return { label: SHORT[d.getMonth()], uploads: found ? Number(found.uploads) : 0 };
  });
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    supabase.rpc('admin_stats').then(({ data, error }) => {
      if (error) setError(error.message);
      else setStats(data as Stats);
    });
  }, []);

  useEffect(() => { load(); }, [load]);
  useLive(['projects', 'access_requests'], load);

  if (error) return <div className="page"><p className="error">{error}</p></div>;
  if (!stats) return <div className="page"><p className="muted">Loading…</p></div>;

  const months = lastSixMonths(stats.uploads_per_month);
  const maxUploads = Math.max(1, ...months.map((m) => m.uploads));
  const totalUploads = months.reduce((s, m) => s + m.uploads, 0);
  const maxViews = Math.max(1, ...stats.most_viewed.map((v) => Number(v.views)));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">STI College Ortigas-Cainta</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat stat-primary">
          <div className="stat-label">Total projects</div>
          <div className="stat-value">{stats.total_projects}</div>
          <div className="stat-note">Approved and published</div>
        </div>
        <div className="stat">
          <div className="stat-label">Registered users</div>
          <div className="stat-value">{stats.active_users}</div>
          <div className="stat-note">Students, faculty, and admins</div>
        </div>
        <Link to="/submissions" className="stat">
          <div className="stat-label">Pending submissions</div>
          <div className="stat-value">{stats.pending_submissions}</div>
          <div className="stat-note warn">Awaiting review</div>
        </Link>
        <Link to="/requests" className="stat">
          <div className="stat-label">Pending access requests</div>
          <div className="stat-value">{stats.pending_requests}</div>
          <div className="stat-note warn">Awaiting a decision</div>
        </Link>
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <h3>Uploads per month</h3>
            <span className="chip">{totalUploads} total</span>
          </div>
          <div className="bars">
            {months.map((m, i) => (
              <div key={i} className="bar-col">
                <div className="bar-num">{m.uploads}</div>
                <div
                  className={i === months.length - 1 ? 'bar bar-on' : 'bar'}
                  style={{ height: `${Math.max(6, (m.uploads / maxUploads) * 120)}px` }}
                />
                <div className="bar-label">{m.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Most-viewed projects</h3>
            <span className="muted small">This month</span>
          </div>
          {stats.most_viewed.length === 0 && <p className="muted">No project views yet this month.</p>}
          {stats.most_viewed.map((v, i) => (
            <div key={v.id} className="hbar">
              <div className="hbar-top">
                <span className="hbar-title">{v.title}</span>
                <span className="hbar-num">{v.views}</span>
              </div>
              <div className="hbar-track">
                <div
                  className="hbar-fill"
                  style={{ width: `${(Number(v.views) / maxViews) * 100}%`, opacity: 1 - i * 0.25 }}
                />
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}