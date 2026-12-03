import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Settings,
  ClipboardList,
  Users,
  CheckCircle,
  Clock,
  MessageSquareWarning,
  X,
  Eye,
  Trash2,
  Mail,
  Phone,
  FileText,
  User,
  Hash,
  Pencil,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { INITIAL_SERVICES } from '../../types/database';
import StatusBadge, { type Status } from '../../components/StatusBadge';

interface RequestRecord {
  id: string;
  reference_number: string;
  service_title: string;
  applicant_name: string;
  applicant_nim: string;
  applicant_email: string;
  applicant_phone: string | null;
  brief_purpose: string;
  status: string;
  admin_note: string | null;
  created_at: string;
}

const STATUS_OPTIONS: Status[] = [
  'Diajukan',
  'Diproses',
  'Diterima',
  'Ditolak',
  'Selesai',
];

const SELECT_COLORS: Record<
  Status,
  { bg: string; text: string; border: string }
> = {
  Diajukan: {
    bg: '#F3F4F6',
    text: '#374151',
    border: '#D1D5DB',
  },
  Diproses: {
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#93C5FD',
  },
  Diterima: {
    bg: '#ECFDF5',
    text: '#047857',
    border: '#6EE7B7',
  },
  Ditolak: {
    bg: '#FEF2F2',
    text: '#B91C1C',
    border: '#FCA5A5',
  },
  Selesai: {
    bg: '#E9F3EE',
    text: '#1F5E47',
    border: '#86EFAC',
  },
};

function normalizeStatus(rawStatus: string): Status {
  const s = (rawStatus || '').toLowerCase();
  if (s === 'diproses' || s === 'in_review' || s === 'in review') return 'Diproses';
  if (s === 'diterima' || s === 'approved' || s === 'accepted') return 'Diterima';
  if (s === 'ditolak' || s === 'rejected') return 'Ditolak';
  if (s === 'selesai' || s === 'completed') return 'Selesai';
  return 'Diajukan';
}

function formatTanggal(iso: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatTanggalLengkap(iso: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return (
    date.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'
  );
}

export default function AdminDashboard() {
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [activeServicesCount, setActiveServicesCount] = useState(
    INITIAL_SERVICES.filter((s) => s.isActive).length
  );
  const [categoriesCount, setCategoriesCount] = useState(
    [...new Set(INITIAL_SERVICES.map((s) => s.category))].length
  );
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Modal Detail Ajuan
  const [detailReq, setDetailReq] = useState<RequestRecord | null>(null);

  // Modal Konfirmasi Hapus
  const [deleteTargetReq, setDeleteTargetReq] = useState<RequestRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Modal Catatan Penolakan
  const [rejectModalReq, setRejectModalReq] = useState<RequestRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);

    const { data: reqData, error: reqError } = await supabase
      .from('requests')
      .select(
        'id, reference_number, service_title, applicant_name, applicant_nim, applicant_email, applicant_phone, brief_purpose, status, admin_note, created_at'
      )
      .order('created_at', { ascending: false });

    if (!reqError && reqData) {
      setRequests(reqData);
    }

    const { data: svcData, error: svcError } = await supabase
      .from('services')
      .select('category, is_active');

    if (!svcError && svcData && svcData.length > 0) {
      const aktif = svcData.filter((s) => s.is_active);
      setActiveServicesCount(aktif.length);
      setCategoriesCount([...new Set(svcData.map((s) => s.category))].length);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const saveStatusUpdate = async (
    req: RequestRecord,
    newStatus: Status,
    note: string | null
  ) => {
    setUpdatingId(req.id);

    const { error } = await supabase
      .from('requests')
      .update({
        status: newStatus,
        admin_note: note,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.id);

    if (!error) {
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? { ...item, status: newStatus, admin_note: note }
            : item
        )
      );

      if (detailReq?.id === req.id) {
        setDetailReq((prev) =>
          prev ? { ...prev, status: newStatus, admin_note: note } : null
        );
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      await supabase.from('audit_logs').insert([
        {
          admin_email: user?.email || 'admin@ruangpulih',
          action:
            newStatus === 'Ditolak' && note
              ? `Menolak ajuan (${note})`
              : `Mengubah status ajuan menjadi "${newStatus}"`,
          target_object: req.reference_number,
        },
      ]);
    }

    setUpdatingId(null);
  };

  const handleStatusSelect = (req: RequestRecord, nextStatus: Status) => {
    if (nextStatus === 'Ditolak') {
      setRejectModalReq(req);
      setRejectReason(req.admin_note || '');
      return;
    }
    saveStatusUpdate(req, nextStatus, null);
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalReq) return;
    await saveStatusUpdate(
      rejectModalReq,
      'Ditolak',
      rejectReason.trim() || 'Berkas atau persyaratan belum memenuhi ketentuan.'
    );
    setRejectModalReq(null);
    setRejectReason('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetReq) return;
    setDeleting(true);

    const { error } = await supabase
      .from('requests')
      .delete()
      .eq('id', deleteTargetReq.id);

    if (!error) {
      setRequests((prev) => prev.filter((item) => item.id !== deleteTargetReq.id));
      if (detailReq?.id === deleteTargetReq.id) {
        setDetailReq(null);
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      await supabase.from('audit_logs').insert([
        {
          admin_email: user?.email || 'admin@ruangpulih',
          action: `Menghapus data ajuan (${deleteTargetReq.applicant_name})`,
          target_object: deleteTargetReq.reference_number,
        },
      ]);
    } else {
      alert('Gagal menghapus ajuan. Pastikan izin DELETE di Supabase sudah aktif.');
    }

    setDeleting(false);
    setDeleteTargetReq(null);
  };

  const now = new Date();
  const monthlyRequestsCount = requests.filter((r) => {
    const d = new Date(r.created_at);
    return (
      d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    );
  }).length;

  const pendingVerificationCount = requests.filter(
    (r) => normalizeStatus(r.status) === 'Diajukan'
  ).length;

  const stats = [
    {
      label: 'Layanan Aktif',
      value: activeServicesCount,
      icon: <CheckCircle size={20} className="text-[#1F5E47]" />,
      bg: '#E9F3EE',
    },
    {
      label: 'Kategori',
      value: categoriesCount,
      icon: <LayoutDashboard size={20} className="text-[#2C4A6E]" />,
      bg: '#EDF2F7',
    },
    {
      label: 'Ajuan Masuk Bulan Ini',
      value: monthlyRequestsCount,
      icon: <ClipboardList size={20} className="text-[#6E4E24]" />,
      bg: '#F5EFE6',
    },
    {
      label: 'Menunggu Verifikasi',
      value: pendingVerificationCount,
      icon: <Clock size={20} className="text-[#7A541C]" />,
      bg: '#FDF8EE',
    },
  ];

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: '#F9FAF8', color: '#181C1A' }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-1">
            <LayoutDashboard size={24} style={{ color: '#1F5E47' }} />
            <h1 className="text-2xl font-bold" style={{ color: '#181C1A' }}>
              Dasbor Pengelola
            </h1>
          </div>
          <p style={{ color: '#4B5550' }} className="text-sm">
            Selamat datang kembali, Admin. Berikut ringkasan aktivitas platform.
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 gap-4 mb-8 sm:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl p-5 border"
              style={{ backgroundColor: stat.bg, borderColor: '#E5E9E6' }}
            >
              <div className="flex items-center gap-2 mb-3">{stat.icon}</div>
              <p className="text-3xl font-bold" style={{ color: '#181C1A' }}>
                {stat.value}
              </p>
              <p className="text-xs mt-1" style={{ color: '#4B5550' }}>
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Quick Nav */}
        <div className="flex flex-wrap gap-3 mb-8">
          <Link
            to="/admin/kelola"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
            style={{ backgroundColor: '#1F5E47', color: '#fff' }}
          >
            <Settings size={16} />
            Kelola Layanan
          </Link>
          <Link
            to="/admin/log"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-opacity hover:opacity-80"
            style={{
              borderColor: '#E5E9E6',
              color: '#1F5E47',
              backgroundColor: '#fff',
            }}
          >
            <ClipboardList size={16} />
            Lihat Log Aktivitas
          </Link>
        </div>

        {/* Recent Requests */}
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ borderColor: '#E5E9E6', backgroundColor: '#fff' }}
        >
          <div
            className="px-6 py-4 border-b flex items-center justify-between"
            style={{ borderColor: '#E5E9E6' }}
          >
            <div className="flex items-center gap-2">
              <Users size={18} style={{ color: '#1F5E47' }} />
              <h2 className="font-semibold text-sm" style={{ color: '#181C1A' }}>
                Ajuan Terbaru
              </h2>
            </div>
            <span className="text-xs" style={{ color: '#4B5550' }}>
              Total: {requests.length} ajuan
            </span>
          </div>

          {loading ? (
            <div className="px-6 py-10 text-center text-sm text-[#4B5550]">
              Memuat data permohonan dari database...
            </div>
          ) : requests.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#4B5550]">
              Belum ada permohonan yang masuk.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ backgroundColor: '#F9FAF8' }}>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Nomor Ref
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Pemohon
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Layanan
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Status
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Tanggal
                    </th>
                    <th className="text-left px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Ubah Status
                    </th>
                    <th className="text-right px-5 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((req, i) => {
                    const currentStatus = normalizeStatus(req.status);
                    const selectStyle =
                      SELECT_COLORS[currentStatus] || SELECT_COLORS.Diajukan;

                    return (
                      <tr
                        key={req.id}
                        className="hover:bg-[#FBFBF9] transition-colors"
                        style={{
                          borderTop: i > 0 ? '1px solid #E5E9E6' : undefined,
                        }}
                      >
                        <td className="px-5 py-4 font-mono text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => setDetailReq(req)}
                            className="text-[#1F5E47] underline hover:opacity-80 text-left"
                            title="Klik untuk melihat detail pengajuan"
                          >
                            {req.reference_number}
                          </button>
                        </td>
                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() => setDetailReq(req)}
                            className="font-medium text-[#181C1A] hover:text-[#1F5E47] transition-colors text-left"
                          >
                            {req.applicant_name}
                          </button>
                        </td>
                        <td className="px-5 py-4 font-medium text-[#181C1A]">
                          {req.service_title}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={currentStatus} />
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-[#4B5550]">
                          {formatTanggal(req.created_at)}
                        </td>
                        <td className="px-5 py-4">
                          <select
                            value={currentStatus}
                            disabled={updatingId === req.id}
                            onChange={(e) =>
                              handleStatusSelect(req, e.target.value as Status)
                            }
                            style={{
                              backgroundColor: selectStyle.bg,
                              color: selectStyle.text,
                              borderColor: selectStyle.border,
                            }}
                            className="rounded-lg border px-3 py-1.5 text-xs font-semibold outline-none transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option
                                key={opt}
                                value={opt}
                                style={{
                                  backgroundColor: '#FFFFFF',
                                  color: '#181C1A',
                                }}
                              >
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailReq(req)}
                              title="Lihat Detail Form"
                              className="rounded-lg border border-[#D4DDD8] bg-white p-1.5 text-[#1F5E47] hover:bg-[#E9F3EE] transition-colors"
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetReq(req)}
                              title="Hapus Ajuan"
                              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Detail Isi Formulir Pemohon */}
      {detailReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E9E6] bg-white p-6 shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5E9E6]">
              <div>
                <span className="inline-block rounded-md bg-[#E9F3EE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1F5E47] mb-1">
                  {detailReq.reference_number}
                </span>
                <h3 className="text-lg font-bold text-[#181C1A]">
                  Detail Formulir Pengajuan
                </h3>
                <p className="text-xs text-[#4B5550]">
                  Diajukan pada {formatTanggalLengkap(detailReq.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailReq(null)}
                className="rounded-lg p-1 text-[#4B5550] hover:bg-[#F2F5F3]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-[#F9FAF8] border border-[#E5E9E6] px-4 py-3">
                <div>
                  <p className="text-xs text-[#4B5550]">Layanan Dipilih</p>
                  <p className="font-semibold text-[#181C1A]">
                    {detailReq.service_title}
                  </p>
                </div>
                <StatusBadge status={normalizeStatus(detailReq.status)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E5E9E6] p-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#4B5550] mb-1">
                    <User size={13} />
                    <span>Nama Lengkap</span>
                  </div>
                  <p className="font-semibold text-[#181C1A]">
                    {detailReq.applicant_name}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E9E6] p-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#4B5550] mb-1">
                    <Hash size={13} />
                    <span>NIM / ID Mahasiswa</span>
                  </div>
                  <p className="font-semibold text-[#181C1A]">
                    {detailReq.applicant_nim}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E9E6] p-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#4B5550] mb-1">
                    <Mail size={13} />
                    <span>Email Kampus</span>
                  </div>
                  <p className="font-medium text-[#181C1A] break-all">
                    {detailReq.applicant_email}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E9E6] p-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#4B5550] mb-1">
                    <Phone size={13} />
                    <span>Nomor HP</span>
                  </div>
                  <p className="font-medium text-[#181C1A]">
                    {detailReq.applicant_phone || '-'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E9E6] bg-[#FBFBF9] p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#181C1A] mb-1.5">
                  <FileText size={14} className="text-[#1F5E47]" />
                  <span>Deskripsi Singkat Kebutuhan</span>
                </div>
                <p className="text-sm text-[#4B5550] whitespace-pre-line leading-relaxed">
                  {detailReq.brief_purpose || 'Tidak ada deskripsi.'}
                </p>
              </div>

              {normalizeStatus(detailReq.status) === 'Ditolak' && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-bold">Alasan Penolakan:</p>
                    <button
                      type="button"
                      onClick={() => {
                        const target = detailReq;
                        setDetailReq(null);
                        setRejectModalReq(target);
                        setRejectReason(target.admin_note || '');
                      }}
                      className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
                    >
                      <Pencil size={11} />
                      Edit
                    </button>
                  </div>
                  <p>{detailReq.admin_note || 'Belum ada catatan.'}</p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#E5E9E6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = detailReq;
                  setDetailReq(null);
                  setDeleteTargetReq(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
              >
                <Trash2 size={14} />
                Hapus Ajuan
              </button>
              <button
                type="button"
                onClick={() => setDetailReq(null)}
                className="rounded-xl bg-[#1F5E47] px-5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Ajuan */}
      {deleteTargetReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E9E6] bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#181C1A]">
                    Hapus Data Ajuan?
                  </h3>
                  <p className="text-xs text-[#4B5550]">
                    {deleteTargetReq.reference_number} — {deleteTargetReq.applicant_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTargetReq(null)}
                className="rounded-lg p-1 text-[#4B5550] hover:bg-[#F2F5F3]"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-[#4B5550] leading-relaxed mb-5">
              Data pengajuan layanan{' '}
              <span className="font-semibold text-[#181C1A]">
                {deleteTargetReq.service_title}
              </span>{' '}
              akan dihapus permanen dari daftar dan tidak bisa dikembalikan.
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTargetReq(null)}
                className="rounded-xl border border-[#D4DDD8] bg-white px-4 py-2 text-xs font-semibold text-[#4B5550] hover:bg-[#F2F5F3]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-60"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Input / Edit Alasan Penolakan */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E9E6] bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
                  <MessageSquareWarning size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#181C1A]">
                    Alasan Penolakan Ajuan
                  </h3>
                  <p className="text-xs text-[#4B5550]">
                    No. Ref: {rejectModalReq.reference_number}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalReq(null)}
                className="rounded-lg p-1 text-[#4B5550] hover:bg-[#F2F5F3]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#181C1A] mb-1.5">
                  Deskripsi / Alasan Ditolak <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Lampiran KTM tidak terbaca atau berkas belum lengkap. Silakan ajukan ulang."
                  className="w-full rounded-xl border border-[#D4DDD8] bg-[#F9FAF8] p-3 text-sm text-[#181C1A] outline-none focus:border-[#1F5E47] focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-[#5A635E]">
                  Catatan ini akan ditampilkan kepada mahasiswa pada halaman Lacak Status.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalReq(null)}
                  className="rounded-xl border border-[#D4DDD8] bg-white px-4 py-2 text-xs font-semibold text-[#4B5550] hover:bg-[#F2F5F3]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
                >
                  Simpan Penolakan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}