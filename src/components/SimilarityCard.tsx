import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Match = { id: string; ref: string; title: string; year: number; score: number };

const THRESHOLD = 0.2; // matches the 20% review threshold in the design

export default function SimilarityCard({ projectId }: { projectId: string }) {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.rpc('similar_projects', { p_id: projectId }).then(({ data, error }) => {
      if (error) setError(error.message);
      else setMatches((data ?? []) as Match[]);
    });
  }, [projectId]);

  if (error) {
    return (
      <section className="card note">
        <strong>Similarity check</strong>
        <p className="error">{error}</p>
      </section>
    );
  }
  if (!matches) return <section className="card"><p className="muted">Checking similarity…</p></section>;

  const top = matches[0]?.score ?? 0;
  const pct = Math.round(top * 100);
  const high = top >= THRESHOLD;

  return (
    <section className={high ? 'card sim sim-high' : 'card sim sim-low'}>
      <strong>{high ? `${pct}% similarity · Review needed` : `${pct}% similarity · Low`}</strong>
      <p className="muted small" style={{ margin: '4px 0 12px' }}>
        {high
          ? 'Above the 20% review threshold. Inspect the matches before deciding; similarity alone is not a verdict. '
          : 'No close match among published projects. '}
        Compared on title and abstract.
      </p>
      {matches.slice(0, 3).map((m) => (
        <div key={m.id} className="match-row">
          <Link to={`/records/${m.id}`} className="match-title">{m.title}</Link>
          <span className="cell-sub">{m.year}</span>
          <span className="match-score">{Math.round(m.score * 100)}%</span>
        </div>
      ))}
    </section>
  );
}