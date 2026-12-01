import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { formatDate, formatSize } from '../lib/format';
import { CATEGORIES, PROGRAMS, PROGRAM_TO_CATEGORY } from '../lib/options';
import StatusBadge from '../components/StatusBadge';

type Rec = {
  id: string;
  ref: string;
  title: string;
  authors: string[];
  adviser: string;
  year: number;
  program: string;
  category: string;
  keywords: string[];
  abstract: string;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  status: string;
  submitted_at: string;
  reviewed_at: string | null;
  submitter: { full_name: string } | null;
};

type Access = {
  id: string;
  ref: string;
  expires_at: string | null;
  decided_at: string | null;
  requester: { full_name: string; role: string; school_id: string | null } | null;
};

const SELECT =
  'id, ref, title, authors, adviser, year, program, category, keywords, abstract, file_path, file_name, file_size, status, submitted_at, reviewed_at, submitter:profiles!submitted_by(full_name)';

const isActive = (a: Access) => !a.expires_at || new Date(a.expires_at) > new Date();

export default function RecordDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [rec, setRec] = useState<Rec | null>(null);
  const [access, setAccess] = useState<Access[]>([]);
  const [views, setViews] = useState(0);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [saved, setSaved] = useState('');

  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [adviser, setAdviser] = useState('');
  const [year, setYear] = useState('');
  const [program, setProgram] = useState('');
  const [category, setCategory] = useState('');
  const [keywords, setKeywords] = useState('');
  const [abstract, setAbstract] = useState('');

  const load = useCallback(async () => {
    const [r, a, v] = await Promise.all([
      supabase.from('projects').select(SELECT).eq('id', id!).single(),
      supabase
        .from('access_requests')
        .select('id, ref, expires_at, decided_at, requester:profiles!user_id(full_name, role, school_id)')
        .eq('project_id', id!)
        .eq('status', 'approved')
        .order('decided_at', { ascending: false }),
      supabase.from('project_views').select('id', { count: 'exact', head: true }).eq('project_id', id!),
    ]);

    if (r.error || !r.data) return setError(r.error?.message ?? 'Record not found.');
    const d = r.data as unknown as Rec;
    setRec(d);
    setTitle(d.title);
    setAuthors(d.authors.join('; '));
    setAdviser(d.adviser);
    setYear(String(d.year));
    setProgram(d.program);
    setCategory(d.category);
    setKeywords(d.keywords.join(', '));
    setAbstract(d.abstract);
    setAccess((a.data ?? []) as unknown as Access[]);
    setViews(v.count ?? 0);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!rec?.file_path) return setPdfUrl(null);
    supabase.storage
      .from('documents')
      .createSignedUrl(rec.file_path, 3600)
      .then(({ data }) => setPdfUrl(data?.signedUrl ?? null));
  }, [rec?.file_path]);

  const changeProgram = (p: string) => {
    setProgram(p);
    if (PROGRAM_TO_CATEGORY[p]) setCategory(PROGRAM_TO_CATEGORY[p]);
  };

  const save = async () => {
    const authorList = authors.split(';').map((s) => s.trim()).filter(Boolean);
    const keywordList = keywords.split(',').map((s) => s.trim()).filter(Boolean);
    const y = Number(year);
    setSaved('');
    if (title.trim().length < 5) return setMsg('Enter the project title.');
    if (authorList.length === 0) return setMsg('Add at least one author.');
    if (!y || y < 1990 || y > 2100) return setMsg('Enter a valid year.');

    setBusy(true);
    setMsg('');
    const { data, error } = await supabase
      .from('projects')
      .update({
        title: title.trim(),
        authors: authorList,
        adviser: adviser.trim(),
        year: y,
        program,
        category,
        keywords: keywordList,
        abstract: abstract.trim(),
      })
      .eq('id', id!)
      .select('id');
    setBusy(false);
    if (error || !data?.length) return setMsg(error?.message ?? 'The changes were not saved.');
    setSaved('Changes saved.');
    load();
  };

  const setStatus = async (status: 'archived' | 'approved') => {
    const verb = status === 'archived' ? 'Archive' : 'Restore';
    const detail =
      status === 'archived'
        ? 'It will disappear from the student catalog and its PDF will stop opening.'
        : 'It will appear in the student catalog again.';
    if (!window.confirm(`${verb} this record? ${detail}`)) return;
    setBusy(true);
    setMsg('');
    const { data, error } = await supabase.from('projects').update({ status }).eq('id', id!).select('id');
    setBusy(false);
    if (error || !data?.length) return setMsg(error?.message ?? 'The status was not changed.');
    load();
  };

  const remove = async () => {
    if (!rec) return;
    const typed = window.prompt(
      'This permanently deletes the record, its requests, bookmarks, and PDF.\nType DELETE to confirm.'
    );
    if (typed !== 'DELETE') return;
    setBusy(true);
    setMsg('');
    const { error } = await supabase.from('projects').delete().eq('id', rec.id);
    if (error) {
      setBusy(false);
      return setMsg(error.message);
    }
    if (rec.file_path) await supabase.storage.from('documents').remove([rec.file_path]);
    navigate('/records');
  };

  // Ending the access date right now stops this person from opening the file
  const revoke = async (a: Access) => {
    if (!window.confirm(`End ${a.requester?.full_name ?? 'this person'}'s access now?`)) return;
    setBusy(true);
    const { error } = await supabase
      .from('access_requests')
      .update({ expires_at: new Date().toISOString() })
      .eq('id', a.id)
      .eq('status', 'approved');
    setBusy(false);
    if (error) return setMsg(error.message);
    load();
  };

  if (error) return <div className="page"><p className="error">{error}</p></div>;
  if (!rec) return <div className="page"><p className="muted">Loading…</p></div>;

  const activeAccess = access.filter(isActive);
  const endedAccess = access.filter((a) => !isActive(a));

  return (
    <div className="page">
      <Link to="/records" className="back">‹ Records</Link>

      <div className="page-head">
        <div>
          <h1>Manage record</h1>
          <p className="muted">{rec.ref} · Submitted by {rec.submitter?.full_name ?? '—'} on {formatDate(rec.submitted_at)}</p>
        </div>
        <StatusBadge status={rec.status} />
      </div>

      <div className="review-grid">
        <div className="stack">
          <section className="card">
            <h3>Details</h3>
            <label className="field">
              <span>Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="field">
              <span>Authors</span>
              <input value={authors} onChange={(e) => setAuthors(e.target.value)} placeholder="Separate with a semicolon" />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Adviser</span>
                <input value={adviser} onChange={(e) => setAdviser(e.target.value)} />
              </label>
              <label className="field">
                <span>Year</span>
                <input type="number" value={year} onChange={(e) => setYear(e.target.value)} />
              </label>
              <label className="field">
                <span>Program</span>
                <select value={program} onChange={(e) => changeProgram(e.target.value)}>
                  {!PROGRAMS.includes(program) && <option value={program}>{program}</option>}
                  {PROGRAMS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {!CATEGORIES.includes(category) && <option value={category}>{category}</option>}
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            </div>
            <label className="field">
              <span>Keywords</span>
              <input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="Separate with commas" />
            </label>
            <label className="field">
              <span>Abstract</span>
              <textarea rows={9} value={abstract} onChange={(e) => setAbstract(e.target.value)} />
            </label>

            <button className="btn btn-primary" disabled={busy} onClick={save}>Save changes</button>
            {saved && <span className="ok"> {saved}</span>}
            {msg && <p className="error">{msg}</p>}
          </section>

          <section className="card">
            <h3>Document</h3>
            {!rec.file_path && <p className="muted">No file is attached to this record.</p>}
            {rec.file_path && (
              <div className="file-row">
                <span className="pdf-tag">PDF</span>
                <div style={{ flex: 1 }}>
                  <div className="cell-title">{rec.file_name ?? 'document.pdf'}</div>
                  <div className="cell-sub">{formatSize(rec.file_size)}</div>
                </div>
                {pdfUrl && (
                  <a className="btn btn-tonal btn-sm" href={pdfUrl} target="_blank" rel="noreferrer">
                    Open PDF ↗
                  </a>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="stack sticky">
          <section className="card">
            <h3>Activity</h3>
            <dl className="facts" style={{ margin: 0 }}>
              <div><dt>Total views</dt><dd>{views}</dd></div>
              <div><dt>People with access</dt><dd>{activeAccess.length}</dd></div>
              {rec.reviewed_at && <div><dt>Published</dt><dd>{formatDate(rec.reviewed_at)}</dd></div>}
            </dl>
          </section>

          <section className="card">
            <h3>People with access</h3>
            {activeAccess.length === 0 && <p className="muted">Nobody has active access.</p>}
            {activeAccess.map((a) => (
              <div key={a.id} className="access-row">
                <div style={{ flex: 1 }}>
                  <div className="cell-title">{a.requester?.full_name ?? '—'}</div>
                  <div className="cell-sub">
                    <span style={{ textTransform: 'capitalize' }}>{a.requester?.role}</span>
                    {a.requester?.school_id ? ` · ID ${a.requester.school_id}` : ''}
                    {' · '}
                    {a.expires_at ? `until ${formatDate(a.expires_at)}` : 'until revoked'}
                  </div>
                </div>
                <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => revoke(a)}>Revoke</button>
              </div>
            ))}
            {endedAccess.length > 0 && (
              <p className="muted small" style={{ marginTop: 10 }}>{endedAccess.length} earlier access period(s) have ended.</p>
            )}
          </section>

          <section className="card danger-zone">
            <h3>Manage</h3>
            {rec.status === 'approved' && (
              <button className="btn btn-tonal btn-block" disabled={busy} onClick={() => setStatus('archived')}>
                Archive record
              </button>
            )}
            {rec.status === 'archived' && (
              <button className="btn btn-primary btn-block" disabled={busy} onClick={() => setStatus('approved')}>
                Restore to catalog
              </button>
            )}
            <button className="btn btn-danger btn-block" style={{ marginTop: 10 }} disabled={busy} onClick={remove}>
              Delete permanently
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}