'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import client from '@/services/api';

type Letter = { status: string; kind_label: string; number: string; purpose: string; applicant_name: string; applicant_nik: string; applicant_address: string; rt_name: string; rt_area: string; signer_name: string; reviewed_at: string };

export default function CetakSuratPage() {
  const { id } = useParams<{ id: string }>();
  const [letter, setLetter] = useState<Letter | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { client.get(`/letter-requests/${id}/`).then(({ data }) => { if (data.status !== 'approved') setError('Surat belum disetujui dan tidak dapat dicetak.'); else setLetter(data); }).catch(() => setError('Surat tidak ditemukan atau Anda tidak memiliki akses.')); }, [id]);
  return <div className="receipt-page"><div className="receipt-toolbar"><Link href="/surat">← Kembali ke persuratan</Link>{letter && <button type="button" onClick={() => window.print()}>Cetak / Simpan PDF</button>}</div>{error ? <p role="alert" className="guard-error">{error}</p> : !letter ? <p role="status" className="guard-loading">Memuat surat...</p> : <article className="receipt-paper letter-paper"><div className="letter-header"><strong>RUKUN TETANGGA {letter.rt_name}</strong>{letter.rt_area && <span>{letter.rt_area}</span>}</div><div className="letter-title"><h1>SURAT PENGANTAR</h1><p>Nomor: {letter.number}</p></div><p>Ketua RT menerangkan bahwa data pemohon yang tercatat adalah:</p><dl><div><dt>Nama</dt><dd>{letter.applicant_name}</dd></div><div><dt>NIK</dt><dd>{letter.applicant_nik || 'Tidak tercatat'}</dd></div><div><dt>Alamat</dt><dd>{letter.applicant_address || 'Tidak tercatat'}</dd></div><div><dt>Jenis pengantar</dt><dd>{letter.kind_label}</dd></div><div><dt>Keperluan</dt><dd>{letter.purpose}</dd></div></dl><p>Surat pengantar ini dibuat berdasarkan pengajuan warga untuk dipergunakan sebagaimana mestinya.</p><div className="letter-signature"><p>Tanggal persetujuan: {letter.reviewed_at?.slice(0, 10)}</p><p>Ketua RT {letter.rt_name}</p><div className="letter-signature-space" /><strong>{letter.signer_name}</strong><small>Tanda tangan basah diperlukan</small></div></article>}</div>;
}
