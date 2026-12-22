'use client';

import { useCallback, useEffect, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';
import ExcelActions from '@/components/ExcelActions';
import { showReasonConfirmAlert } from '@/lib/swalUtils';

type Event = { id: number; title: string; kind: string; kind_label: string; scheduled_at: string; location: string; description: string; status: 'scheduled' | 'cancelled'; cancellation_reason: string };
const columns = [{ key: 'title', label: 'Kegiatan' }, { key: 'kind_label', label: 'Jenis' }, { key: 'scheduled_at', label: 'Waktu WIB' }, { key: 'location', label: 'Lokasi' }, { key: 'description', label: 'Keterangan' }, { key: 'status', label: 'Status' }, { key: 'cancellation_reason', label: 'Alasan Pembatalan' }];
const blank = { title: '', kind: 'work', scheduled_at: '', location: '', description: '' };

export default function AgendaPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState(blank);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const rows: Event[] = [];
      for (let page = 1; page <= 1000; page++) { const { data } = await client.get('/community-events/', { params: { page } }); if (!Array.isArray(data.results)) throw new Error('Invalid response'); rows.push(...data.results); if (!data.next) { setEvents(rows); return; } }
      throw new Error('Too many pages');
    } catch { setError('Agenda gagal dimuat. Periksa koneksi lalu coba lagi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { try { const user = JSON.parse(localStorage.getItem('user') || '{}'); setCanEdit(user.role === 'rt' || (user.role === 'staff' && user.staff_position === 'sekretaris')); } catch { setCanEdit(false); } load(); }, [load]);
  const openForm = (event?: Event) => { setEditing(event?.id || null); setForm(event ? { title: event.title, kind: event.kind, scheduled_at: event.scheduled_at.replace(' ', 'T').slice(0, 16), location: event.location, description: event.description } : blank); setFormError(''); setOpen(true); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError('');
    try { if (editing) await client.patch(`/community-events/${editing}/`, form); else await client.post('/community-events/', form); setOpen(false); setNotice('Agenda berhasil disimpan.'); await load(); }
    catch (err: any) { const data = err.response?.data; setFormError(data?.error || (data && typeof data === 'object' ? Object.values(data).flat().join(' ') : 'Agenda gagal disimpan.')); }
    finally { setSaving(false); }
  };
  const cancel = async (event: Event) => {
    const reason = await showReasonConfirmAlert('Batalkan kegiatan?', `${event.title} akan dibatalkan dan tetap tersimpan di riwayat.`, 'Ya, batalkan');
    if (!reason) return;
    setSaving(true); setError('');
    try { await client.post(`/community-events/${event.id}/cancel/`, { reason }); setNotice('Agenda dibatalkan; riwayat tetap tersedia.'); await load(); }
    catch (err: any) { setError(err.response?.data?.error || 'Agenda gagal dibatalkan.'); } finally { setSaving(false); }
  };

  return <div className="community-page p-4 md:p-8 xl:p-10 max-w-[1500px] mx-auto"><div className="flex flex-col sm:flex-row justify-between gap-4 mb-7"><div><p className="text-[11px] font-bold tracking-[.14em] text-[#75877c] mb-2">KEGIATAN LINGKUNGAN</p><h2 className="text-2xl md:text-3xl font-bold">Agenda RT</h2><p className="mt-2">Jadwal kerja bakti, rapat, dan kegiatan lingkungan.</p></div>{canEdit && <button onClick={() => openForm()} className="px-5 py-3 bg-[#225c45] text-white font-semibold">+ Tambah agenda</button>}</div>
    <ExcelActions title="Agenda RT" endpoint="/community-events/" columns={columns} />
    {notice && <div className="form-hint mb-4" role="status">{notice}</div>}{error && <div className="guard-error mb-4" role="alert">{error} <button onClick={load}>Coba lagi</button></div>}
    {loading ? <p className="guard-loading" role="status">Memuat agenda...</p> : !error && !events.length ? <div className="bg-white rounded-2xl border border-[#e2e9e1] p-8 text-center text-sm text-gray-500">Belum ada agenda kegiatan.</div> : !error && <div className="grid md:grid-cols-2 gap-4">{events.map((event) => <article className="bg-white rounded-2xl border border-[#e2e9e1] p-5" key={event.id}><div className="flex justify-between gap-3"><span className="text-xs font-bold text-[#54735e]">{event.kind_label}</span><span className={`text-xs font-bold ${event.status === 'cancelled' ? 'text-red-700' : 'text-[#225c45]'}`}>{event.status === 'cancelled' ? 'Dibatalkan' : 'Dijadwalkan'}</span></div><h3 className="font-bold text-lg mt-3">{event.title}</h3><p className="text-sm text-[#607567] mt-2">{event.scheduled_at} WIB · {event.location}</p>{event.description && <p className="text-sm text-gray-700 whitespace-pre-wrap mt-3">{event.description}</p>}{event.cancellation_reason && <p className="text-sm text-red-700 mt-3">Alasan pembatalan: {event.cancellation_reason}</p>}{canEdit && event.status === 'scheduled' && <div className="flex gap-3 mt-5"><button onClick={() => openForm(event)} className="text-sm text-[#225c45] font-semibold">Edit</button><button onClick={() => cancel(event)} disabled={saving} className="text-sm text-red-700 font-semibold">Batalkan</button></div>}</article>)}</div>}
    <Modal isOpen={open} onClose={() => { if (!saving) setOpen(false); }} title={editing ? 'Edit agenda' : 'Tambah agenda'} size="lg"><form onSubmit={save} className="space-y-4">{formError && <p className="excel-error" role="alert">{formError}</p>}<p className="form-hint">Waktu yang diisi menggunakan WIB.</p><label className="block">Nama kegiatan *<input className="w-full mt-2 border" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={160} required /></label><label className="block">Jenis *<select className="w-full mt-2 border" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}><option value="work">Kerja bakti</option><option value="meeting">Rapat</option><option value="other">Lainnya</option></select></label><label className="block">Tanggal dan waktu (WIB) *<input className="w-full mt-2 border" type="datetime-local" value={form.scheduled_at} onChange={(event) => setForm({ ...form, scheduled_at: event.target.value })} required /></label><label className="block">Lokasi *<input className="w-full mt-2 border" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} maxLength={255} required /></label><label className="block">Keterangan<textarea className="w-full mt-2 border" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="flex justify-end gap-3 pt-3"><button type="button" disabled={saving} onClick={() => setOpen(false)} className="px-5 rounded-xl bg-gray-100">Batal</button><button type="submit" disabled={saving} className="px-5 text-white font-semibold">{saving ? 'Menyimpan...' : 'Simpan'}</button></div></form></Modal>
  </div>;
}
