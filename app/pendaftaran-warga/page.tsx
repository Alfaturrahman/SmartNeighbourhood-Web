'use client';

import { useCallback, useEffect, useState } from 'react';
import client from '@/services/api';
import Swal from 'sweetalert2';

type Request = { id: number; name: string; email: string; phone: string; address: string; ktp: string; kk: string; status: 'pending' | 'approved' | 'rejected'; created_at: string; rejection_reason: string };

export default function RegistrationRequestsPage() {
  const [rows, setRows] = useState<Request[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const load = useCallback(async () => { setLoading(true); try { const { data } = await client.get('/registration-requests/'); setRows(data); setError(''); } catch { setError('Pendaftaran warga gagal dimuat.'); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (item: Request, decision: 'approve' | 'reject') => {
    const result = await Swal.fire({ icon: decision === 'approve' ? 'question' : 'warning', title: decision === 'approve' ? 'Setujui pendaftar?' : 'Tolak pendaftar?', text: `${item.name} akan ${decision === 'approve' ? 'mendapat akun warga.' : 'tetap tidak dapat login.'}`, input: decision === 'reject' ? 'textarea' : undefined, inputPlaceholder: 'Alasan penolakan', inputValidator: (value: string) => decision === 'reject' && !String(value || '').trim() ? 'Alasan wajib diisi.' : undefined, showCancelButton: true, confirmButtonText: decision === 'approve' ? 'Ya, setujui' : 'Ya, tolak', cancelButtonText: 'Batal', confirmButtonColor: decision === 'approve' ? '#225c45' : '#b14e3b' });
    if (!result.isConfirmed) return;
    try { await client.post('/registration-requests/', { id: item.id, decision, reason: result.value || '' }); await Swal.fire({ icon: 'success', title: 'Berhasil', text: decision === 'approve' ? 'Akun warga sudah aktif.' : 'Pendaftaran ditolak.' }); load(); } catch (err: any) { await Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.error || 'Coba lagi.' }); }
  };
  return <main className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">LAYANAN WARGA</p><h1 className="text-2xl md:text-3xl font-bold">Pendaftaran warga</h1><p className="mt-2 text-[#607665]">Periksa data sebelum menyetujui akun baru.</p>{error && <p className="guard-error mt-5">{error}</p>}<section className="mt-6 bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Pendaftar', 'Kontak', 'Alamat', 'Status', 'Aksi'].map((item) => <th className="p-4 text-left" key={item}>{item}</th>)}</tr></thead><tbody>{rows.map((item) => <tr className="border-t" key={item.id}><td className="p-4"><b>{item.name}</b><small className="block text-gray-500">NIK {item.ktp}</small></td><td className="p-4">{item.email}<small className="block text-gray-500">{item.phone}</small></td><td className="p-4">{item.address}</td><td className="p-4">{item.status === 'pending' ? 'Menunggu' : item.status === 'approved' ? 'Disetujui' : `Ditolak: ${item.rejection_reason}`}</td><td className="p-4">{item.status === 'pending' && <div className="flex gap-2"><button onClick={() => decide(item, 'approve')} className="text-[#225c45] font-bold">Setujui</button><button onClick={() => decide(item, 'reject')} className="text-red-700 font-bold">Tolak</button></div>}</td></tr>)}{!loading && !rows.length && <tr><td colSpan={5} className="p-8 text-center text-gray-500">Belum ada pendaftaran.</td></tr>}</tbody></table></section></main>;
}
