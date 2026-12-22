'use client';

import { useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';

type Attachment = { id: number; filename: string; size: number };

export default function AttachmentButton({ kind, id, canUpload }: { kind: 'fee' | 'cash'; id: number; canUpload: boolean }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const endpoint = `/attachments/${kind}/${id}/`;

  const load = async () => {
    setLoading(true); setError('');
    try { const { data } = await client.get(endpoint); if (!Array.isArray(data.results)) throw new Error(); setFiles(data.results); }
    catch { setError('Daftar lampiran gagal dimuat.'); }
    finally { setLoading(false); }
  };
  const upload = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    if (!selected || selected.size === 0 || selected.size > 1024 * 1024) { setError('Pilih file PDF, PNG, atau JPG berukuran maksimal 1 MB.'); return; }
    setLoading(true);
    try {
      const body = new FormData(); body.append('file', selected);
      await client.post(endpoint, body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSelected(null); setInputKey((value) => value + 1); await load();
    } catch (err: any) { setError(err.response?.data?.error || 'Unggah gagal. Jika koneksi terputus, muat ulang daftar sebelum mencoba lagi.'); }
    finally { setLoading(false); }
  };
  const download = async (file: Attachment) => {
    setLoading(true); setError('');
    try {
      const { data } = await client.get(`${endpoint}${file.id}/`, { responseType: 'blob' });
      const url = URL.createObjectURL(data); const link = document.createElement('a'); link.href = url; link.download = file.filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError('Lampiran gagal diunduh.'); }
    finally { setLoading(false); }
  };

  return <><button type="button" onClick={() => { setOpen(true); setSelected(null); load(); }}>Lampiran</button><Modal isOpen={open} title="Lampiran transaksi" onClose={() => { if (!loading) setOpen(false); }}>
    <div className="space-y-4"><p className="text-sm text-gray-600">PDF, PNG, atau JPG. Maksimal 1 MB per file dan 3 file per transaksi.</p>{error && <p className="excel-error" role="alert">{error}</p>}{loading ? <p role="status" className="text-sm text-gray-500">Memproses...</p> : files.length ? <ul className="space-y-2">{files.map((file) => <li key={file.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f5f8f4] p-3 text-sm"><span className="break-all">{file.filename} <small className="text-gray-500">({Math.ceil(file.size / 1024)} KB)</small></span><button type="button" onClick={() => download(file)} className="text-[#225c45] font-semibold">Unduh</button></li>)}</ul> : !error && <p className="text-sm text-gray-500">Belum ada lampiran.</p>}
      {canUpload && files.length < 3 && <form onSubmit={upload} className="space-y-3"><label className="block text-sm">Pilih file<input key={inputKey} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" onChange={(event) => setSelected(event.target.files?.[0] || null)} className="block w-full mt-2" required /></label><button type="submit" disabled={loading} className="px-4 py-2 text-white font-semibold">Unggah lampiran</button></form>}
      {!canUpload && <p className="text-xs text-gray-500">Lampiran tidak dapat ditambahkan pada status transaksi ini.</p>}
    </div>
  </Modal></>;
}
