import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useLive } from '../lib/useLive';
import { formatDate } from '../lib/format';
import StatusBadge from '../components/StatusBadge';

type Row = {
  id: string;
  ref: string;
  title: string;
  program: string;
  status: string;
  submitted_at: string;
  submitter: { full_name: string } | null;
};

type Tab = 'pending' | 'revision' | 'all';

export default function Submissions() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('pending');
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    supabase
      .from('projects')
      .select('id, ref, title, program, status, submitted_at, submitter:profiles!submitted_by(full_name)')
      .order('submitted_at', { ascending: false })
      .limit(500)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setRows((data ?? []) as unknown as Row[]);
        setLoading(false);
      });
  }, []);

  useEffect(() => { load(); }, [load]);
  useLive(['projects'], load);

  const counts = useMemo(
    () => ({
      pending: rows.filter((r) => r.status === 'pending').length,
      revision: rows.filter((r) => r.status === 'revision').length,
      all: rows.length,
    }),
    [rows]
  );

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows
      .filter((r) => tab === 'all' || r.status === tab)
      .filter(
        (r) =>
          !term ||
          r.title.toLowerCase().includes(term) ||
          (r.submitter?.full_name ?? '').toLowerCase().includes(term)
      );
  }, [rows, tab, q]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Submissions</h1>
          <p className="muted">Review incoming research</p>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search title or submitter"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="tabs">
          {([
            ['pending', 'Pending'],
            ['revision', 'Revision'],
            ['all', 'All'],
          ] as [Tab, string][]).map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? 'tab tab-on' : 'tab'}
              onClick={() => setTab(key)}
            >
              {label} {counts[key]}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <section className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Submitter</th>
              <th>Program</th>
              <th>Submitted</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={6} className="muted">Loading…</td></tr>
            )}
            {!loading && shown.length === 0 && (
              <tr><td colSpan={6} className="muted">Nothing here.</td></tr>
            )}
            {shown.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="cell-title">{r.title}</div>
                  <div className="cell-sub">{r.ref}</div>
                </td>
                <td>{r.submitter?.full_name ?? '—'}</td>
                <td>{r.program}</td>
                <td>{formatDate(r.submitted_at)}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="right">
                  <Link className="btn btn-tonal btn-sm" to={`/submissions/${r.id}`}>Review ›</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="muted small" style={{ marginTop: 12 }}>
        Showing {shown.length} of {rows.length} submissions
      </p>
    </div>
  );
}