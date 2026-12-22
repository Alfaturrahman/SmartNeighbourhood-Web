'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import { showConfirmAlert, showReasonConfirmAlert } from '@/lib/swalUtils';

type Letter = { id: number; kind_label: string; purpose: string; status: 'pending' | 'approved' | 'rejected'; number: string; applicant_name: string; rejection_reason: string; created_at: string };
const columns = [{ key: 'number', label: 'Nomor Surat' }, { key: 'applicant_name', label: 'Pemohon' }, { key: 'kind_label', label: 'Jenis' }, { key: 'purpose', label: 'Keperluan' }, { key: 'status', label: 'Status' }, { key: 'created_at', label: 'Diajukan' }, { key: 'rejection_reason', label: 'Alasan Penolakan' }];

export default function SuratPage() {
  const [role, setRole] = useState('');
  const [letters, setLetters] = useState<Letter[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('domicile');
  const [purpose, setPurpose] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const rows: Letter[] = [];
      for (let page = 1; page <= 1000; page++) {
        const { data } = await client.get('/letter-requests/', { params: { page } });
        if (!Array.isArray(data.results)) throw new Error('Invalid response');
        rows.push(...data.results);
        if (!data.next) { setLetters(rows); return; }
      }
      throw new Error('Too many pages');
    } catch { setError('Data surat gagal dimuat. Periksa koneksi lalu coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { try { setRole(JSON.parse(localStorage.getItem('user') || '{}').role || ''); } catch { setRole(''); } load(); }, [load]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try { await client.post('/letter-requests/', { kind, purpose }); setOpen(false); setPurpose(''); setNotice('Pengajuan dikirim dan menunggu keputusan ketua RT.'); await load(); }
    catch (err: any) { setFormError(err.response?.data?.error || 'Pengajuan gagal dikirim. Periksa profil warga dan koneksi.'); }
    finally { setSaving(false); }
  };
  const decide = async (letter: Letter, decision: 'approve' | 'reject') => {
    let reason = '';
    if (decision === 'reject') { const input = await showReasonConfirmAlert('Tolak pengajuan surat?', `Pengajuan ${letter.applicant_name} akan ditolak.`, 'Ya, tolak', 'Alasan penolakan'); if (!input) return; reason = input; }
    else { const result = await showConfirmAlert('Setujui pengajuan surat?', `Pengajuan ${letter.applicant_name} siap diproses dan dicetak.`, 'Ya, setujui'); if (!result.isConfirmed) return; }
    setSaving(true); setError('');
    try { await client.post(`/letter-requests/${letter.id}/decide/`, { decision, reason }); setNotice(decision === 'approve' ? 'Pengajuan disetujui. Dokumen siap dicetak untuk tanda tangan basah.' : 'Pengajuan ditolak.'); await load(); }
    catch (err: any) { setError(err.response?.data?.error || 'Pengajuan gagal diproses.'); }
    finally { setSaving(false); }
  };

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">LAYANAN WARGA</p><h2 className="text-2xl md:text-3xl font-bold">Persuratan</h2><p className="mt-2">Ajukan dan pantau surat pengantar lingkungan.</p></div>{role === 'warga' && <button onClick={() => { setFormError(''); setOpen(true); }} className="px-5 py-3 bg-[#225c45] text-white font-semibold">+ Ajukan surat</button>}</div>
    <p className="form-hint mb-4">Surat yang disetujui harus dicetak dan ditandatangani langsung oleh ketua RT.</p><ExcelActions title="Pengajuan surat" endpoint="/letter-requests/" columns={columns} />
    {notice && <div role="status" className="form-hint mb-4">{notice}</div>}{error && <div role="alert" className="guard-error mb-4">{error} <button onClick={load}>Coba lagi</button></div>}
    <div className="bg-white rounded-2xl border border-[#e2e9e1] overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Pemohon', 'Jenis', 'Keperluan', 'Nomor', 'Status', 'Aksi'].map((label) => <th className="px-5 py-3 text-left" key={label}>{label}</th>)}</tr></thead><tbody>{!loading && !error && letters.map((letter) => <tr className="border-t border-gray-100" key={letter.id}><td className="p-4">{letter.applicant_name}</td><td className="p-4">{letter.kind_label}</td><td className="p-4">{letter.purpose}{letter.rejection_reason && <small className="block text-red-700 mt-1">Alasan: {letter.rejection_reason}</small>}</td><td className="p-4">{letter.number || '—'}</td><td className="p-4">{{ pending: 'Menunggu', approved: 'Disetujui', rejected: 'Ditolak' }[letter.status]}</td><td className="p-4 whitespace-nowrap">{role === 'rt' && letter.status === 'pending' ? <><button disabled={saving} onClick={() => decide(letter, 'approve')}>Setujui</button> <button disabled={saving} onClick={() => decide(letter, 'reject')}>Tolak</button></> : letter.status === 'approved' ? <Link className="text-[#225c45] underline" href={`/surat/cetak/${letter.id}`}>Lihat surat</Link> : '—'}</td></tr>)}{!loading && !error && !letters.length && <tr><td colSpan={6} className="p-8 text-center text-gray-500">Belum ada pengajuan surat.</td></tr>}{loading && <tr><td colSpan={6} className="p-8 text-center text-gray-500">Memuat data...</td></tr>}</tbody></table></div>
    <Modal isOpen={open} onClose={() => { if (!saving) setOpen(false); }} title="Ajukan surat pengantar"><form onSubmit={submit} className="space-y-4"><p className="form-hint">Data nama, NIK, dan alamat diambil dari profil warga. Pastikan data sudah benar sebelum mengajukan.</p>{formError && <p role="alert" className="excel-error">{formError}</p>}<label className="block">Jenis surat *<select className="w-full mt-2 border" value={kind} onChange={(event) => setKind(event.target.value)}><option value="domicile">Pengantar domisili</option><option value="business">Pengantar usaha</option><option value="skck">Pengantar SKCK</option><option value="other">Pengantar lainnya</option></select></label><label className="block">Keperluan *<textarea className="w-full mt-2 border" rows={4} value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={1000} placeholder="Jelaskan tujuan pengajuan surat." required /></label><div className="flex justify-end gap-3 pt-3"><button type="button" disabled={saving} onClick={() => setOpen(false)} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Mengirim...' : 'Kirim pengajuan'}</button></div></form></Modal>
  </div>;
}
