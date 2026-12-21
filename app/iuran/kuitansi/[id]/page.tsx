'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import client from '@/services/api';

type Receipt = { id: number; house_number: string; method: string; status: string; note: string; created_at: string; verified_at: string | null; created_by_name: string; verified_by_name: string | null; reversal_reason: string; allocations: { invoice: number; fee_name: string; period: string; amount: string }[] };
const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 }).format(value);

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { client.get(`/fee-payments/${id}/`).then(({ data }) => setReceipt(data)).catch(() => setError('Kuitansi tidak ditemukan atau Anda tidak memiliki akses.')); }, [id]);

  return <div className="receipt-page"><div className="receipt-toolbar"><Link href="/iuran">← Kembali ke iuran</Link>{receipt && <button type="button" onClick={() => window.print()}>Cetak / Simpan PDF</button>}</div>
    {error ? <p role="alert" className="guard-error">{error}</p> : !receipt ? <p role="status" className="guard-loading">Memuat kuitansi...</p> : <article className="receipt-paper">
      <div className="receipt-heading"><div><p>RUANG RT</p><h1>Kuitansi iuran</h1><span>Bukti pencatatan pembayaran lingkungan</span></div><div className={`receipt-status receipt-status-${receipt.status}`}>{{ confirmed: 'DITERIMA', pending: 'MENUNGGU VERIFIKASI', rejected: 'DITOLAK', reversed: 'DIBATALKAN' }[receipt.status] || receipt.status}</div></div>
      <div className="receipt-meta"><div><small>Nomor kuitansi</small><strong>IUR-{String(receipt.id).padStart(6, '0')}</strong></div><div><small>Rumah</small><strong>{receipt.house_number}</strong></div><div><small>Tanggal pencatatan</small><strong>{receipt.created_at}</strong></div><div><small>Metode</small><strong>{receipt.method === 'cash' ? 'Tunai' : 'Transfer'}</strong></div></div>
      <table><thead><tr><th>Jenis iuran</th><th>Periode</th><th>Nominal</th></tr></thead><tbody>{receipt.allocations.map((item) => <tr key={item.invoice}><td>{item.fee_name}</td><td>{item.period.slice(0, 7)}</td><td>{money(Number(item.amount))}</td></tr>)}</tbody></table>
      <div className="receipt-total"><span>Total pembayaran</span><strong>{money(receipt.allocations.reduce((sum, item) => sum + Number(item.amount), 0))}</strong></div>
      <div className="receipt-footer"><div><small>Dicatat oleh</small><strong>{receipt.created_by_name}</strong></div><div><small>Diverifikasi oleh</small><strong>{receipt.verified_by_name || 'Belum diverifikasi'}</strong></div></div>
      {receipt.note && <p className="receipt-note">Catatan: {receipt.note}</p>}{receipt.reversal_reason && <p className="receipt-note">Alasan pembatalan: {receipt.reversal_reason}</p>}
      <p className="receipt-disclaimer">Dokumen ini mencerminkan status pembayaran pada saat ditampilkan.</p>
    </article>}
  </div>;
}
