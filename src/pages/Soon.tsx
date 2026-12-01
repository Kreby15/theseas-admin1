export default function Soon({ title }: { title: string }) {
  return (
    <div className="page">
      <h1>{title}</h1>
      <p className="muted">This page is built in the next round.</p>
    </div>
  );
}