export const residentColumns = [
  { key: 'name', label: 'Nama' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Telepon' },
  { key: 'address', label: 'Alamat' }, { key: 'status', label: 'Status' }, { key: 'ktp', label: 'Nomor KTP' },
  { key: 'kk', label: 'Nomor KK' }, { key: 'jumlah_keluarga', label: 'Jumlah Keluarga' }, { key: 'kepala_keluarga', label: 'Kepala Keluarga' },
];
export const personnelColumns = [
  { key: 'name', label: 'Nama' }, { key: 'phone', label: 'Telepon' }, { key: 'email', label: 'Email' },
  { key: 'address', label: 'Alamat' }, { key: 'area', label: 'Area' }, { key: 'status', label: 'Status' }, { key: 'notes', label: 'Catatan' },
];
export const announcementColumns = [
  { key: 'title', label: 'Judul' }, { key: 'content', label: 'Isi' }, { key: 'author', label: 'Penulis' },
  { key: 'priority', label: 'Prioritas' }, { key: 'date', label: 'Tanggal' },
];
export const feedbackColumns = [
  { key: 'title', label: 'Judul' }, { key: 'content', label: 'Isi' }, { key: 'author', label: 'Pengirim' },
  { key: 'date', label: 'Tanggal' }, { key: 'reply', label: 'Balasan' }, { key: 'replied_by', label: 'Dibalas Oleh' },
];
export const scheduleColumns = [
  { key: 'name', label: 'Nama Petugas' }, { key: 'shift', label: 'Shift' }, { key: 'schedule_type', label: 'Jenis Jadwal' },
  { key: 'date', label: 'Tanggal' }, { key: 'start_date', label: 'Tanggal Mulai' }, { key: 'end_date', label: 'Tanggal Berakhir' },
  { key: 'time', label: 'Jam' }, { key: 'status', label: 'Status' }, { key: 'notes', label: 'Catatan' },
];
export const houseColumns = [
  { key: 'number', label: 'Nomor Rumah' }, { key: 'address', label: 'Alamat' },
  { key: 'owner_name', label: 'Pemilik' }, { key: 'family_count', label: 'Jumlah KK' },
];
export const familyColumns = [
  { key: 'number', label: 'Nomor KK' }, { key: 'head_name', label: 'Kepala Keluarga' },
  { key: 'house_number', label: 'Nomor Rumah' }, { key: 'occupancy', label: 'Status Tinggal' }, { key: 'resident_count', label: 'Jumlah Anggota' },
];
export const feeInvoiceColumns = [
  { key: 'house_number', label: 'Rumah' }, { key: 'fee_name', label: 'Iuran' }, { key: 'period', label: 'Periode' },
  { key: 'amount', label: 'Tagihan' }, { key: 'paid', label: 'Dibayar' }, { key: 'outstanding', label: 'Sisa' },
];
