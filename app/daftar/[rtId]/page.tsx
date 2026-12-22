'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Swal from 'sweetalert2';

const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

export default function RegisterResidentPage() {
  const { rtId } = useParams<{ rtId: string }>();
  const [rt, setRt] = useState<{ name: string; area: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', ktp: '', kk: '', password: '' });
  useEffect(() => { fetch(`${api}/public/rt/${rtId}/`).then((r) => r.ok ? r.json() : null).then(setRt).catch(() => setRt(null)); }, [rtId]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true);
    try { const response = await fetch(`${api}/public/rt/${rtId}/register/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Pendaftaran gagal.'); await Swal.fire({ icon: 'success', title: 'Pendaftaran diterima', text: data.message, confirmButtonColor: '#225c45' }); setForm({ name: '', email: '', phone: '', address: '', ktp: '', kk: '', password: '' }); }
    catch (error) { await Swal.fire({ icon: 'error', title: 'Pendaftaran gagal', text: error instanceof Error ? error.message : 'Coba lagi.', confirmButtonColor: '#b14e3b' }); }
    finally { setSaving(false); }
  };
  if (!rt) return <main className="min-h-screen grid place-items-center p-6 text-center"><p>Link pendaftaran tidak valid atau sedang dimuat.</p></main>;
  return <main className="registration-form min-h-screen bg-[#edf3ed] p-5 grid place-items-center"><form onSubmit={submit} className="w-full max-w-xl rounded-3xl bg-white p-6 sm:p-9 shadow-xl border border-[#dce9da] space-y-5"><p className="text-xs font-bold tracking-[.15em] text-[#6c8974]">PENDAFTARAN WARGA</p><h1 className="text-3xl font-bold text-[#225c45]">{rt.name}</h1><p className="text-sm text-[#607665]">{rt.area || 'Lengkapi data. Pengurus RT akan memverifikasi sebelum akun aktif.'}</p><label className="block font-semibold">Nama lengkap *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><div className="grid sm:grid-cols-2 gap-4"><label className="block font-semibold">Email *<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label className="block font-semibold">Telepon *<input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label></div><label className="block font-semibold">Alamat *<textarea required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label><div className="grid sm:grid-cols-2 gap-4"><label className="block font-semibold">NIK (16 digit) *<input required inputMode="numeric" pattern="[0-9]{16}" value={form.ktp} onChange={(e) => setForm({ ...form, ktp: e.target.value })} /></label><label className="block font-semibold">Nomor KK (opsional)<input inputMode="numeric" pattern="[0-9]{16}" value={form.kk} onChange={(e) => setForm({ ...form, kk: e.target.value })} /></label></div><label className="block font-semibold">Buat sandi *<input required type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label><button className="w-full rounded-xl bg-[#225c45] py-3 font-bold text-white disabled:opacity-60" disabled={saving}>{saving ? 'Mengirim...' : 'Kirim pendaftaran'}</button></form></main>;
}
