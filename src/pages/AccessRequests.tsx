import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useLive } from '../lib/useLive';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../lib/format';
import StatusBadge from '../components/StatusBadge';

type Row = {
  id: string;
  ref: string;
  purpose: string;
  message: string;
  status: string;
  created_at: string;
  decided_at: string | null;
  reason: string | null;
  expires_at: string | null;
  requester: { full_name: string; role: string; school_id: string | null } | null;
  project: { id: string; title: string } | null;
};

type Tab = 'pending' | 'approved' | 'declined' | 'all';

const SELECT =
  'id, ref, purpose, message, status, created_at, decided_at, reason, expires_at, requester:profiles!user_id(full_name, role, school_id), project:projects!project_id(id, title)';

const DURATIONS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '0', label: 'Until revoked' },
];

// An approved request whose end date has passed counts as expired
const effective = (r: Row) =>
  r.status === 'approved' && r.expires_at && new Date(r.expires_at) <= new Date() ? 'expired' : r.status;

export default function AccessRequests() {
  const { userId } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('pending');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [duration, setDuration] = useState('30');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('access_requests')
      .select(SELECT)
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) setError(error.message);
    else setRows((data ?? []) as unknown as Row[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useLive(['access_requests'], load);

  const counts = useMemo(
    () => ({
      pending: rows.filter((r) => r.status === 'pending').length,
      approved: rows.filter((r) => r.status === 'approved').length,
      declined: rows.filter((r) => r.status === 'declined').length,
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
          (r.requester?.full_name ?? '').toLowerCase().includes(term) ||
          (r.project?.title ?? '').toLowerCase().includes(term) ||
          r.ref.toLowerCase().includes(term)
      );
  }, [rows, tab, q]);

  const sel = rows.find((r) => r.id === selectedId) ?? null;

  const choose = (id: string) => {
    setSelectedId(id);
    setReason('');
    setMsg('');
  };

  const decide = async (status: 'approved' | 'declined') => {
    if (!sel) return;
    if (status === 'declined' && !reason.trim()) {
      return setMsg('Give a reason so the student knows what to change.');
    }
    setBusy(true);
    setMsg('');
    const expires =
      status === 'approved' && duration !== '0'
        ? new Date(Date.now() + Number(duration) * 86400000).toISOString()
        : null;
    const { data, error } = await supabase
      .from('access_requests')
      .update({
        status,
        decided_by: userId,
        decided_at: new Date().toISOString(),
        reason: status === 'declined' ? reason.trim() : null,
        expires_at: expires,
      })
      .eq('id', sel.id)
      .eq('status', 'pending')
      .select('id');
    setBusy(false);
    if (error || !data?.length) {
      return setMsg(error?.message ?? 'Not saved. The request may have been cancelled by the student.');
    }
    setReason('');
    await load();
  };

  // Ending the access date right now stops the student from opening the file
  const revoke = async () => {
    if (!sel || !window.confirm('End this person’s access to the document now?')) return;
    setBusy(true);
    setMsg('');
    const { data, error } = await supabase
      .from('access_requests')
      .update({ expires_at: new Date().toISOString() })
      .eq('id', sel.id)
      .eq('status', 'approved')
      .select('id');
    setBusy(false);
    if (error || !data?.length) return setMsg(error?.message ?? 'Could not revoke access.');
    await load();
  };

  const eff = sel ? effective(sel) : null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Access Requests</h1>
          <p className="muted">Decide who can read full documents</p>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search requester, project, or request ID"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="tabs">
          {([
            ['pending', 'Pending'],
            ['approved', 'Approved'],
            ['declined', 'Declined'],
            ['all', 'All'],
          ] as [Tab, string][]).map(([key, label]) => (
            <button key={key} className={tab === key ? 'tab tab-on' : 'tab'} onClick={() => setTab(key)}>
              {label} {counts[key]}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="split">
        <section className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Requester</th>
                <th>Project</th>
                <th>Purpose</th>
                <th>Requested</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="muted">Loading…</td></tr>}
              {!loading && shown.length === 0 && <tr><td colSpan={5} className="muted">Nothing here.</td></tr>}
              {shown.map((r) => (
                <tr
                  key={r.id}
                  className={r.id === selectedId ? 'row-click row-on' : 'row-click'}
                  onClick={() => choose(r.id)}
                >
                  <td>
                    <div className="cell-title">{r.requester?.full_name ?? '—'}</div>
                    <div className="cell-sub">{r.ref}</div>
                  </td>
                  <td>{r.project?.title ?? '—'}</td>
                  <td>{r.purpose}</td>
                  <td>{formatDate(r.created_at)}</td>
                  <td><StatusBadge status={effective(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <aside className="sticky">
          <section className="card">
            {!sel && <p className="muted">Select a request to review it.</p>}

            {sel && (
              <>
                <div className="card-head">
                  <h3>Request details</h3>
                  <StatusBadge status={eff!} />
                </div>

                <dl className="facts">
                  <div><dt>Requester</dt><dd>{sel.requester?.full_name ?? '—'}</dd></div>
                  <div>
                    <dt>Role</dt>
                    <dd style={{ textTransform: 'capitalize' }}>
                      {sel.requester?.role ?? '—'}{sel.requester?.school_id ? ` · ID ${sel.requester.school_id}` : ''}
                    </dd>
                  </div>
                  <div><dt>Project</dt><dd>{sel.project?.title ?? '—'}</dd></div>
                  <div><dt>Purpose</dt><dd>{sel.purpose}</dd></div>
                  <div><dt>Requested</dt><dd>{formatDate(sel.created_at)}</dd></div>
                </dl>

                {sel.message && (
                  <div className="comment-box">
                    <div className="comment-label">Message from the requester</div>
                    {sel.message}
                  </div>
                )}

                {sel.status === 'pending' && (
                  <>
                    <label className="field" style={{ marginTop: 18 }}>
                      <span>Access duration</span>
                      <select value={duration} onChange={(e) => setDuration(e.target.value)}>
                        {DURATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                      </select>
                    </label>
                    <button className="btn btn-primary btn-block" disabled={busy} onClick={() => decide('approved')}>
                      Approve access
                    </button>

                    <label className="field" style={{ marginTop: 18 }}>
                      <span>Reason for declining</span>
                      <textarea
                        rows={3}
                        placeholder="Explain what the student should change…"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                    <button className="btn btn-danger btn-block" disabled={busy} onClick={() => decide('declined')}>
                      Decline request
                    </button>
                  </>
                )}

                {sel.status === 'approved' && (
                  <>
                    <p className="muted" style={{ marginTop: 16 }}>
                      {eff === 'expired'
                        ? 'This access has ended.'
                        : sel.expires_at
                        ? `Access runs until ${formatDate(sel.expires_at)}.`
                        : 'Access stays open until you revoke it.'}
                    </p>
                    {eff !== 'expired' && (
                      <button className="btn btn-danger btn-block" disabled={busy} onClick={revoke}>
                        Revoke access
                      </button>
                    )}
                  </>
                )}

                {sel.status === 'declined' && sel.reason && (
                  <div className="comment-box" style={{ marginTop: 16 }}>
                    <div className="comment-label">Reason sent to the student</div>
                    {sel.reason}
                  </div>
                )}

                {sel.status === 'cancelled' && <p className="muted" style={{ marginTop: 16 }}>The requester cancelled this request.</p>}

                {msg && <p className="error">{msg}</p>}
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}