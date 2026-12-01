import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { CATEGORIES } from '../lib/options';
import StatusBadge from '../components/StatusBadge';

type Row = {
  id: string;
  ref: string;
  title: string;
  authors: string[];
  year: number;
  program: string;
  category: string;
  status: string;
  submitter: { full_name: string } | null;
};

type Tab = 'approved' | 'archived' | 'all';

export default function Records() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('approved');
  const [category, setCategory] = useState('All');
  const [q, setQ] = useState('');

  useEffect(() => {
    supabase
      .from('projects')
      .select('id, ref, title, authors, year, program, category, status, submitter:profiles!submitted_by(full_name)')
      .in('status', ['approved', 'archived'])
      .order('year', { ascending: false })
      .limit(1000)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setRows((data ?? []) as unknown as Row[]);
        setLoading(false);
      });
  }, []);

  const counts = useMemo(
    () => ({
      approved: rows.filter((r) => r.status === 'approved').length,
      archived: rows.filter((r) => r.status === 'archived').length,
      all: rows.length,
    }),
    [rows]
  );

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows
      .filter((r) => tab === 'all' || r.status === tab)
      .filter((r) => category === 'All' || r.category === category)
      .filter(
        (r) =>
          !term ||
          r.title.toLowerCase().includes(term) ||
          r.authors.join(' ').toLowerCase().includes(term) ||
          r.ref.toLowerCase().includes(term)
      );
  }, [rows, tab, category, q]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Records</h1>
          <p className="muted">Manage the published repository</p>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search title, author, or ID"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="tabs">
          {([
            ['approved', 'Published'],
            ['archived', 'Archived'],
            ['all', 'All'],
          ] as [Tab, string][]).map(([key, label]) => (
            <button key={key} className={tab === key ? 'tab tab-on' : 'tab'} onClick={() => setTab(key)}>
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
              <th>Authors</th>
              <th>Year</th>
              <th>Program</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="muted">Loading…</td></tr>}
            {!loading && shown.length === 0 && <tr><td colSpan={6} className="muted">No records found.</td></tr>}
            {shown.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="cell-title">{r.title}</div>
                  <div className="cell-sub">{r.ref} · {r.category}</div>
                </td>
                <td>{r.authors.join(', ')}</td>
                <td>{r.year}</td>
                <td>{r.program}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="right">
                  <Link className="btn btn-tonal btn-sm" to={`/records/${r.id}`}>Manage ›</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="muted small" style={{ marginTop: 12 }}>
        Showing {shown.length} of {rows.length} records
      </p>
    </div>
  );
}