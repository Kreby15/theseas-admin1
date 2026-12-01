const LABELS: Record<string, string> = {
  pending: 'Pending review',
  revision: 'Needs revision',
  rejected: 'Rejected',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Expired',
  archived: 'Archived',
};

export default function StatusBadge({ status }: { status: string }) {
  return <span className={`badge badge-${status}`}>{LABELS[status] ?? status}</span>;
}