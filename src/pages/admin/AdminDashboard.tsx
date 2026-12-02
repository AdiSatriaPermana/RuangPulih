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

  // State modal catatan penolakan
  const [rejectModalReq, setRejectModalReq] = useState<RequestRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);

    const { data: reqData, error: reqError } = await supabase
      .from('requests')
      .select(
        'id, reference_number, service_title, applicant_name, applicant_nim, status, admin_note, created_at'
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
    // Jika diubah ke selain Ditolak, hapus catatan penolakan lama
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
      <div className="max-w-5xl mx-auto px-6 py-10">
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
        <div className="flex gap-3 mb-8">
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
                    <th className="text-left px-6 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Nomor Ref
                    </th>
                    <th className="text-left px-6 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Pemohon
                    </th>
                    <th className="text-left px-6 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Layanan
                    </th>
                    <th className="text-left px-6 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Status
                    </th>
                    <th className="text-left px-6 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Tanggal
                    </th>
                    <th className="text-left px-6 py-3 font-medium text-xs uppercase tracking-wide text-[#4B5550]">
                      Ubah Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((req, i) => {
                    const currentStatus = normalizeStatus(req.status);
                    return (
                      <tr
                        key={req.id}
                        style={{
                          borderTop: i > 0 ? '1px solid #E5E9E6' : undefined,
                        }}
                      >
                        <td className="px-6 py-4 font-mono text-xs font-semibold text-[#1F5E47]">
                          {req.reference_number}
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-medium text-[#181C1A]">
                            {req.applicant_name}
                          </div>
                          <div className="text-xs text-[#4B5550]">
                            NIM: {req.applicant_nim}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-medium text-[#181C1A]">
                          {req.service_title}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={currentStatus} />
                            {currentStatus === 'Ditolak' && req.admin_note && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectModalReq(req);
                                  setRejectReason(req.admin_note || '');
                                }}
                                className="text-[11px] text-[#B91C1C] underline hover:opacity-80 text-left max-w-[180px] truncate"
                                title="Klik untuk mengedit alasan penolakan"
                              >
                                Alasan: {req.admin_note}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-[#4B5550]">
                          {formatTanggal(req.created_at)}
                        </td>
                        <td className="px-6 py-4">
                          <select
                            value={currentStatus}
                            disabled={updatingId === req.id}
                            onChange={(e) =>
                              handleStatusSelect(
                                req,
                                e.target.value as Status
                              )
                            }
                            className="rounded-lg border border-[#D4DDD8] bg-[#F9FAF8] px-2.5 py-1.5 text-xs font-medium text-[#181C1A] outline-none focus:border-[#1F5E47] disabled:opacity-50"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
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