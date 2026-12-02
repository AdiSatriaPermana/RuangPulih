export type Status = 'Diajukan' | 'Diproses' | 'Diterima' | 'Ditolak' | 'Selesai';

interface StatusBadgeProps {
  status: Status;
}

const STATUS_STYLES: Record<Status, { bg: string; text: string; border: string }> = {
  Diajukan: {
    bg: '#F3F4F6',
    text: '#374151',
    border: '#E5E7EB',
  },
  Diproses: {
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#BFDBFE',
  },
  Diterima: {
    bg: '#ECFDF5',
    text: '#047857',
    border: '#A7F3D0',
  },
  Ditolak: {
    bg: '#FEF2F2',
    text: '#B91C1C',
    border: '#FECACA',
  },
  Selesai: {
    bg: '#E9F3EE',
    text: '#1F5E47',
    border: '#C6DFD3',
  },
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Diajukan;

  return (
    <span
      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
      style={{
        backgroundColor: style.bg,
        color: style.text,
        borderColor: style.border,
      }}
    >
      {status}
    </span>
  );
}