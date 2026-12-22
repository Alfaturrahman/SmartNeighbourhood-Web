'use client';

import { useRef, useState } from 'react';
import client from '@/services/api';
import Modal from '@/components/Modal';

type Column = { key: string; label: string; example?: string };
type Props = {
  title: string;
  endpoint: string;
  columns: Column[];
  importKind?: 'residents' | 'security-personnel';
  filter?: (row: any) => boolean;
  onImported?: () => void;
};

function describeErrors(detail: unknown, columns: Column[]) {
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return String(detail);
  return Object.entries(detail).map(([field, messages]) => `${columns.find((column) => column.key === field)?.label || field}: ${Array.isArray(messages) ? messages.join(', ') : String(messages)}`).join('; ');
}

async function workbook(columns: Column[], rows: Record<string, unknown>[], filename: string, templateKind?: Props['importKind']) {
  const ExcelJS = await import('exceljs');
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Data');
  sheet.columns = columns.map((column) => ({ header: column.label, key: column.key, width: 24 }));
  sheet.columns.forEach((column) => { column.numFmt = '@'; });
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF225C45' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  rows.forEach((row) => sheet.addRow(Object.fromEntries(columns.map(({ key }) => [key, row[key] == null ? '' : String(row[key])]))));
  if (templateKind) {
    const instructions = book.addWorksheet('Petunjuk');
    instructions.columns = [{ width: 100 }];
    [
      'Isi data di sheet Data mulai baris 2. Jangan ubah nama atau urutan kolom.',
      templateKind === 'residents' ? 'Wajib: Nama. Email, telepon, dan alamat opsional. Impor hanya membuat profil; email diperlukan untuk membuat akun login.' : 'Wajib: Nama dan Telepon.',
      'Status boleh kosong, aktif, atau tidak aktif. Maksimal 500 baris.',
      'Isi telepon, nomor KTP, dan nomor KK sebagai teks. KTP dan KK jika diisi harus 16 digit.',
      'Data duplikat akan dilewati. Simpan kembali sebagai file .xlsx.',
    ].forEach((line) => instructions.addRow([line]));
    instructions.getColumn(1).alignment = { wrapText: true, vertical: 'top' };
  }
  const bytes = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ExcelActions({ title, endpoint, columns, importKind, filter, onImported }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [rowNumbers, setRowNumbers] = useState<number[]>([]);
  const [preview, setPreview] = useState(false);
  const [result, setResult] = useState<{ created: number; skipped: number; errors: { row: number; detail: unknown }[] } | null>(null);

  const exportData = async () => {
    setBusy(true); setError('');
    try {
      const all: any[] = [];
      let page = 1;
      while (true) {
        const response = await client.get(endpoint, { params: { page } });
        const data = response.data;
        const pageRows = Array.isArray(data) ? data : data.results;
        if (!Array.isArray(pageRows)) throw new Error('Format data dari server tidak dikenali.');
        all.push(...pageRows);
        if (!data.next) break;
        page += 1;
        if (page > 1000) throw new Error('Terlalu banyak halaman untuk diekspor.');
      }
      await workbook(columns, filter ? all.filter(filter) : all, `${title.toLowerCase().replace(/\s+/g, '-')}.xlsx`);
    } catch { setError('Ekspor gagal. Periksa koneksi dan coba lagi.'); }
    finally { setBusy(false); }
  };

  const readFile = async (file?: File) => {
    if (!file) return;
    setError(''); setResult(null);
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 2 * 1024 * 1024) { setError('Pilih file .xlsx dengan ukuran maksimal 2 MB.'); return; }
    setBusy(true);
    try {
      const ExcelJS = await import('exceljs');
      const book = new ExcelJS.Workbook();
      await book.xlsx.load(await file.arrayBuffer());
      const sheet = book.worksheets[0];
      if (!sheet || sheet.rowCount > 501 || sheet.columnCount > 40) throw new Error('File harus memiliki maksimal 500 baris dan 40 kolom.');
      const headers = columns.map((column) => column.label);
      if (headers.some((header, index) => String(sheet.getRow(1).getCell(index + 1).value || '').trim() !== header)) throw new Error('Kolom tidak sesuai. Unduh dan gunakan format Excel yang tersedia.');
      const parsed: Record<string, unknown>[] = [];
      const sourceRows: number[] = [];
      for (let i = 2; i <= sheet.rowCount; i++) {
        const row: Record<string, unknown> = {};
        columns.forEach((column, index) => {
          const value = sheet.getRow(i).getCell(index + 1).value;
          if (value && typeof value === 'object') throw new Error(`Baris ${i}: rumus, tanggal, dan tautan tidak didukung. Masukkan nilai sebagai teks.`);
          if (typeof value === 'number' && ['ktp', 'kk', 'phone'].includes(column.key)) throw new Error(`Baris ${i}: ${column.label} harus berupa teks agar angka nol di depan tidak hilang.`);
          row[column.key] = value == null ? '' : String(value).trim();
        });
        if (Object.values(row).some(Boolean)) { parsed.push(row); sourceRows.push(i); }
      }
      if (!parsed.length) throw new Error('File tidak berisi data. Isi baris mulai dari baris 2.');
      setRows(parsed); setRowNumbers(sourceRows); setPreview(true);
    } catch (err) { setError(err instanceof Error ? err.message : 'File Excel tidak dapat dibaca.'); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ''; }
  };

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const response = await client.post(`/imports/${importKind}/`, { rows });
      setResult(response.data); onImported?.();
    } catch { setError('Impor gagal. Periksa koneksi dan coba lagi.'); }
    finally { setBusy(false); }
  };

  return <div className="excel-actions">
    <div className="excel-buttons">
      <button type="button" onClick={exportData} disabled={busy}>Ekspor Excel</button>
      {importKind && <><button type="button" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await workbook(columns, [], `format-${title.toLowerCase().replace(/\s+/g, '-')}.xlsx`, importKind); } catch { setError('Format Excel gagal dibuat. Coba lagi.'); } finally { setBusy(false); } }}>Unduh format</button><button type="button" disabled={busy} onClick={() => inputRef.current?.click()}>Impor Excel</button><input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(event) => readFile(event.target.files?.[0])} /></>}
    </div>
    {error && !preview && <p className="excel-error" role="alert">{error}</p>}
    <Modal isOpen={preview} onClose={() => { if (!busy) { setPreview(false); setResult(null); } }} title={result ? 'Hasil impor' : `Periksa impor ${title.toLowerCase()}`} size="lg">
      {result ? <div className="excel-result"><p><strong>{result.created}</strong> berhasil ditambahkan · <strong>{result.skipped}</strong> duplikat dilewati · <strong>{result.errors.length}</strong> gagal</p>{result.errors.length > 0 && <ul>{result.errors.map((item, index) => <li key={index}>Baris Excel {rowNumbers[item.row - 2]}: {describeErrors(item.detail, columns)}</li>)}</ul>}<button type="button" onClick={() => { setPreview(false); setResult(null); }}>Tutup</button></div> : <div className="excel-preview"><p><strong>{rows.length} baris</strong> siap diperiksa. {importKind === 'residents' ? 'Email yang sudah terdaftar' : 'Nama dan nomor telepon yang sama'} akan dilewati.</p>{importKind === 'residents' && <p className="form-hint">Impor hanya membuat profil warga, belum membuat akun login.</p>}<div className="excel-preview-table"><table><thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{rows.slice(0, 5).map((row, index) => <tr key={index}>{columns.map((column) => <td key={column.key}>{String(row[column.key] || '—')}</td>)}</tr>)}</tbody></table></div>{rows.length > 5 && <small>Menampilkan 5 baris pertama.</small>}{error && <p className="excel-error" role="alert">{error}</p>}<div className="excel-preview-buttons"><button type="button" onClick={() => setPreview(false)} disabled={busy}>Batal</button><button type="button" onClick={submit} disabled={busy}>{busy ? 'Mengimpor...' : 'Impor data'}</button></div></div>}
    </Modal>
  </div>;
}
