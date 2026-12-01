import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatSize } from '../lib/format';
import StatusBadge from '../components/StatusBadge';
import SimilarityCard from '../components/SimilarityCard';

type Detail = {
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
  review_comment: string | null;
  submitter: { full_name: string; school_id: string | null } | null;
};

export default function SubmissionReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userId } = useAuth();

  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase
      .from('projects')
      .select(
        'id, ref, title, authors, adviser, year, program, category, keywords, abstract, file_path, file_name, file_size, status, submitted_at, reviewed_at, review_comment, submitter:profiles!submitted_by(full_name, school_id)'
      )
      .eq('id', id!)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setD(data as unknown as Detail);
      });
  }, [id]);

  // A one-hour signed link to the private PDF
  useEffect(() => {
    if (!d?.file_path) return;
    supabase.storage
      .from('documents')
      .createSignedUrl(d.file_path, 3600)
      .then(({ data }) => setPdfUrl(data?.signedUrl ?? null));
  }, [d?.file_path]);

  const decide = async (status: 'approved' | 'revision' | 'rejected', note: string | null) => {
    setBusy(true);
    setMsg('');
    const { data, error } = await supabase
      .from('projects')
      .update({
        status,
        review_comment: note,
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id!)
      .select('id');
    setBusy(false);
    if (error || !data?.length) {
      setMsg(error?.message ?? 'The change was not saved. Check your administrator permissions.');
      return;
    }
    navigate('/submissions');
  };

  const approve = () => {
    if (window.confirm('Approve this submission and publish it to the repository?')) decide('approved', null);
  };
  const revise = () => {
    if (!comment.trim()) return setMsg('Describe the changes you need before requesting a revision.');
    if (window.confirm('Send this revision request to the student?')) decide('revision', comment.trim());
  };
  const reject = () => {
    if (!reason.trim()) return setMsg('Explain why this upload is being rejected.');
    if (window.confirm('Reject this submission?')) decide('rejected', reason.trim());
  };

  if (error) return <div className="page"><p className="error">{error}</p></div>;
  if (!d) return <div className="page"><p className="muted">Loading…</p></div>;

  return (
    <div className="page">
      <Link to="/submissions" className="back">‹ Submissions</Link>

      <div className="page-head">
        <div>
          <h1>Submission review</h1>
          <p className="muted">{d.ref} · Uploaded {formatDate(d.submitted_at)}</p>
        </div>
        <StatusBadge status={d.status} />
      </div>

      <div className="review-grid">
        <div className="stack">
          <section className="card">
            <div className="chip-row">
              <span className="chip">{d.category}</span>
              <span className="chip chip-muted">{d.year}</span>
            </div>
            <h2 className="review-title">{d.title}</h2>
            <p className="muted">{d.authors.join(' · ')}</p>

            <dl className="facts">
              <div><dt>Program</dt><dd>{d.program}</dd></div>
              <div><dt>Adviser</dt><dd>{d.adviser || '—'}</dd></div>
              <div>
                <dt>Submitted by</dt>
                <dd>{d.submitter?.full_name ?? '—'}{d.submitter?.school_id ? ` · ID ${d.submitter.school_id}` : ''}</dd>
              </div>
            </dl>

            {d.keywords.length > 0 && (
              <div className="chip-row">
                {d.keywords.map((k) => <span key={k} className="chip">{k}</span>)}
              </div>
            )}
          </section>

          <section className="card">
            <h3>Abstract</h3>
            <p className="abstract">{d.abstract}</p>
          </section>

          <section className="card">
            <h3>Document preview</h3>
            {!d.file_path && <p className="muted">No file is attached to this submission.</p>}
            {d.file_path && (
              <>
                <div className="file-row">
                  <span className="pdf-tag">PDF</span>
                  <div style={{ flex: 1 }}>
                    <div className="cell-title">{d.file_name ?? 'document.pdf'}</div>
                    <div className="cell-sub">{formatSize(d.file_size)}</div>
                  </div>
                  {pdfUrl && (
                    <a className="btn btn-tonal btn-sm" href={pdfUrl} target="_blank" rel="noreferrer">
                      Open full PDF ↗
                    </a>
                  )}
                </div>
                {pdfUrl ? (
                  <iframe className="pdf-frame" src={pdfUrl} title="Document preview" />
                ) : (
                  <p className="muted small">Preparing a secure link…</p>
                )}
              </>
            )}
          </section>

          <SimilarityCard projectId={d.id} />
        </div>

        <aside className="stack sticky">
          <section className="card">
            <h3>Review decision</h3>

            {d.status === 'pending' ? (
              <>
                <button className="btn btn-primary btn-block" disabled={busy} onClick={approve}>
                  Approve submission
                </button>

                <label className="field" style={{ marginTop: 18 }}>
                  <span>Revision comment</span>
                  <textarea
                    rows={3}
                    placeholder="Describe the changes needed…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </label>
                <button className="btn btn-tonal btn-block" disabled={busy} onClick={revise}>
                  Request revision
                </button>

                <label className="field" style={{ marginTop: 18 }}>
                  <span>Rejection reason</span>
                  <textarea
                    rows={3}
                    placeholder="Explain why this upload is being rejected…"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <button className="btn btn-danger btn-block" disabled={busy} onClick={reject}>
                  Reject submission
                </button>

                {msg && <p className="error">{msg}</p>}
              </>
            ) : (
              <>
                <p className="muted">
                  {d.reviewed_at ? `Reviewed on ${formatDate(d.reviewed_at)}.` : 'This submission is no longer pending.'}
                </p>
                {d.review_comment && (
                  <div className="comment-box">
                    <div className="comment-label">Comment sent to the student</div>
                    {d.review_comment}
                  </div>
                )}
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}