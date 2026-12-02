import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Check, X, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import StatusBadge, { type Status } from '../components/StatusBadge';

interface TrackResult {
  ref: string;
  serviceTitle: string;
  status: Status;
  message: string;
  adminNote: string | null;
  timestamp: string;
}

function normalizeStatus(rawStatus: string): {
  status: Status;
  message: string;
} {
  const s = (rawStatus || '').toLowerCase();

  if (s === 'diproses' || s === 'in review' || s === 'in_review' || s === 'referred') {
    return {
      status: 'Diproses',
      message: 'Permohonan sedang ditinjau dan diverifikasi oleh pengelola layanan.',
    };
  }
  if (s === 'diterima' || s === 'approved' || s === 'accepted') {
    return {
      status: 'Diterima',
      message:
        'Permohonan kamu telah disetujui dan sedang memasuki tahap penyelesaian akhir.',
    };
  }
  if (s === 'ditolak' || s === 'rejected') {
    return {
      status: 'Ditolak',
      message:
        'Permohonan belum dapat disetujui. Silakan periksa catatan pengelola di bawah ini.',
    };
  }
  if (s === 'selesai' || s === 'completed') {
    return {
      status: 'Selesai',
      message:
        'Permohonan telah selesai diproses. Silakan cek email atau hubungi unit layanan terkait.',
    };
  }

  return {
    status: 'Diajukan',
    message: 'Permohonan kamu telah berhasil diajukan dan menunggu antrean verifikasi.',
  };
}

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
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

const TrackStatus: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [inputRef, setInputRef] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null | 'not-found'>(null);

  useEffect(() => {
    const refParam = searchParams.get('ref');
    if (refParam) {
      setInputRef(refParam);
      handleSearch(refParam);
    }
  }, []);

  async function handleSearch(ref?: string) {
    const query = (ref ?? inputRef).trim().toUpperCase();
    if (!query) return;

    setLoading(true);
    setResult(null);

    const { data, error } = await supabase
      .from('requests')
      .select('*')
      .eq('reference_number', query)
      .single();

    if (error || !data) {
      setResult('not-found');
    } else {
      const mapped = normalizeStatus(data.status);
      setResult({
        ref: data.reference_number,
        serviceTitle: data.service_title,
        status: mapped.status,
        message: mapped.message,
        adminNote: data.admin_note || null,
        timestamp: formatTimestamp(data.updated_at || data.created_at),
      });
    }

    setLoading(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleSearch();
  }

  // Menentukan tahap milestone (1 - 4)
  const getStepNumber = (status: Status): number => {
    switch (status) {
      case 'Diajukan':
        return 1;
      case 'Diproses':
        return 2;
      case 'Diterima':
      case 'Ditolak':
        return 3;
      case 'Selesai':
        return 4;
      default:
        return 1;
    }
  };

  const currentStep =
    result && result !== 'not-found' ? getStepNumber(result.status) : 1;
  const isRejected =
    result && result !== 'not-found' && result.status === 'Ditolak';

  const milestones = [
    {
      num: '01',
      label: 'Diajukan',
      step: 1,
    },
    {
      num: '02',
      label: 'Diproses',
      step: 2,
    },
    {
      num: '03',
      label:
        result && result !== 'not-found'
          ? result.status === 'Ditolak'
            ? 'Ditolak'
            : result.status === 'Diterima' || result.status === 'Selesai'
            ? 'Diterima'
            : 'Terima / Tolak'
          : 'Terima / Tolak',
      step: 3,
    },
    {
      num: '04',
      label: 'Selesai',
      step: 4,
    },
  ];

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-start py-14 px-4"
      style={{ backgroundColor: '#F9FAF8', color: '#181C1A' }}
    >
      <div className="w-full max-w-xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold mb-2" style={{ color: '#181C1A' }}>
            Lacak Status Ajuan
          </h1>
          <p className="text-sm" style={{ color: '#4B5550' }}>
            Masukkan nomor referensi untuk melihat tahapan permohonanmu.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl p-6 mb-6 shadow-2xs"
          style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E9E6' }}
        >
          <label
            htmlFor="ref-input"
            className="block text-sm font-medium mb-2"
            style={{ color: '#181C1A' }}
          >
            Nomor Referensi
          </label>
          <input
            id="ref-input"
            type="text"
            value={inputRef}
            onChange={(e) => setInputRef(e.target.value)}
            placeholder="Contoh: RP-2026-001"
            className="w-full rounded-xl px-4 py-2.5 text-sm outline-none mb-4 uppercase focus:border-[#1F5E47]"
            style={{
              border: '1px solid #E5E9E6',
              backgroundColor: '#F9FAF8',
              color: '#181C1A',
            }}
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: '#1F5E47' }}
          >
            <Search size={16} />
            {loading ? 'Mencari...' : 'Lacak'}
          </button>
        </form>

        {result === 'not-found' && (
          <div
            className="rounded-2xl p-6 text-center text-sm"
            style={{
              backgroundColor: '#FFF5F5',
              border: '1px solid #F5C6C6',
              color: '#7A2020',
            }}
          >
            Nomor referensi tidak ditemukan. Pastikan kode yang dimasukkan sudah benar.
          </div>
        )}

        {result && result !== 'not-found' && (
          <div
            className="rounded-2xl p-6 shadow-2xs"
            style={{ backgroundColor: '#FFFFFF', border: '1px solid #E5E9E6' }}
          >
            {/* Header Info Ajuan */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium" style={{ color: '#4B5550' }}>
                Nomor Referensi
              </span>
              <StatusBadge status={result.status} />
            </div>

            <p className="text-lg font-bold mb-0.5" style={{ color: '#181C1A' }}>
              {result.ref}
            </p>
            <p className="text-xs font-semibold mb-1" style={{ color: '#1F5E47' }}>
              Layanan: {result.serviceTitle}
            </p>
            <p className="text-xs mb-6" style={{ color: '#4B5550' }}>
              Pembaruan terakhir: {result.timestamp}
            </p>

            {/* Stepper Milestone 01 --- 02 --- 03 --- 04 */}
            <div className="mb-6 rounded-xl border border-[#E5E9E6] bg-[#FBFBF9] px-3 py-5 sm:px-5">
              <div className="flex items-start justify-between">
                {milestones.map((item, idx) => {
                  const isPassed = currentStep > item.step;
                  const isCurrent = currentStep === item.step;
                  const isStep3Rejected = item.step === 3 && isRejected;
                  const isStep4Blocked = item.step === 4 && isRejected;

                  // Warna lingkaran
                  let circleBg = '#FFFFFF';
                  let circleBorder = '#D4DDD8';
                  let circleText = '#7A847E';

                  if (isStep3Rejected) {
                    circleBg = '#B91C1C';
                    circleBorder = '#B91C1C';
                    circleText = '#FFFFFF';
                  } else if (isPassed || isCurrent) {
                    circleBg = '#1F5E47';
                    circleBorder = '#1F5E47';
                    circleText = '#FFFFFF';
                  }

                  // Warna garis penghubung ke kanan
                  const lineActive =
                    currentStep > item.step && !(item.step === 3 && isRejected);

                  return (
                    <React.Fragment key={item.num}>
                      <div className="flex flex-col items-center text-center w-16 sm:w-20 shrink-0">
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold transition-all"
                          style={{
                            backgroundColor: circleBg,
                            borderColor: circleBorder,
                            color: circleText,
                            boxShadow: isCurrent
                              ? isStep3Rejected
                                ? '0 0 0 4px rgba(185, 28, 28, 0.15)'
                                : '0 0 0 4px rgba(31, 94, 71, 0.15)'
                              : 'none',
                          }}
                        >
                          {isStep3Rejected ? (
                            <X size={16} />
                          ) : isPassed ? (
                            <Check size={16} />
                          ) : (
                            item.num
                          )}
                        </div>
                        <span
                          className="mt-2 text-[11px] sm:text-xs leading-tight"
                          style={{
                            fontWeight: isCurrent || isPassed ? 700 : 500,
                            color: isStep3Rejected
                              ? '#B91C1C'
                              : isStep4Blocked
                              ? '#9CA3AF'
                              : isCurrent || isPassed
                              ? '#181C1A'
                              : '#5A635E',
                          }}
                        >
                          {item.label}
                        </span>
                      </div>

                      {idx < milestones.length - 1 && (
                        <div
                          className="mt-4 h-0.5 flex-1 mx-1 transition-colors"
                          style={{
                            backgroundColor: lineActive ? '#1F5E47' : '#DCE3DF',
                          }}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Pesan Status */}
            <div
              className="rounded-xl px-4 py-3 text-sm"
              style={{
                backgroundColor: '#F9FAF8',
                border: '1px solid #E5E9E6',
                color: '#4B5550',
              }}
            >
              {result.message}
            </div>

            {/* Kotak Deskripsi Alasan Penolakan dari Admin */}
            {result.status === 'Ditolak' && (
              <div
                className="mt-4 rounded-xl p-4 text-sm"
                style={{
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#991B1B',
                }}
              >
                <div className="flex items-center gap-2 font-bold mb-1">
                  <AlertCircle size={16} />
                  <span>Alasan Penolakan dari Pengelola</span>
                </div>
                <p className="text-xs leading-relaxed text-[#7F1D1D]">
                  {result.adminNote ||
                    'Pengajuan belum memenuhi persyaratan yang ditentukan. Silakan hubungi unit layanan untuk informasi lebih lanjut.'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TrackStatus;