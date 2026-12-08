// Daftar Resmi 42 Penerima Program Bantuan UKT Yatim (BUKTY) 2026/2027 - SK Pantukhir

export function normalizePantukhirText(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactPantukhirText(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export const PANTUKHIR_RECIPIENTS_PRESET = [
  { no: 1, nama: 'Rahmad Gustaf Kurniawan Lubis', perguruan_tinggi: 'Universitas Islam Negeri Sumatera Utara/UINSU' },
  { no: 2, nama: 'M Fati Alam Lubis', perguruan_tinggi: 'Universitas Malikussaleh' },
  { no: 3, nama: 'Anisa Ramadani Hsb', perguruan_tinggi: 'UIN Sjech M. Djamil Djambek Bukittinggi' },
  { no: 4, nama: 'Rahmat', perguruan_tinggi: 'IAIN Pare-Pare' },
  { no: 5, nama: 'Siti Zulaikha Lubis', perguruan_tinggi: 'Universitas Negeri Medan' },
  { no: 6, nama: 'Widya Nurbayanti', perguruan_tinggi: 'UIN Syarif Hidayatullah Jakarta' },
  { no: 7, nama: 'Muhamad Ega Arya Rizky', perguruan_tinggi: 'Universitas Indonesia' },
  { no: 8, nama: 'Nawal Luna Afina Ghaisani', perguruan_tinggi: 'Universitas Pembangunan Nasional Veteran Jakarta' },
  { no: 9, nama: 'Lathifa Nur Shabila', perguruan_tinggi: 'Universitas Jenderal Soedirman' },
  { no: 10, nama: 'Widya Nur Faizah', perguruan_tinggi: 'UIN Sunan Ampel Surabaya' },
  { no: 11, nama: 'Zakila Angelina Yahya', perguruan_tinggi: 'Universitas Jember' },
  { no: 12, nama: 'Resifa Wulandari', perguruan_tinggi: 'UIN Sultan Syarif Kasim Riau' },
  { no: 13, nama: 'Zahra Munawwira', perguruan_tinggi: 'UIN Ar-Raniry Banda Aceh' },
  { no: 14, nama: 'Sarah Aini Saragih', perguruan_tinggi: 'UIN Sunan Kalijaga Yogyakarta' },
  { no: 15, nama: 'Racy Gea Noverita', perguruan_tinggi: 'UIN Raden Fatah Palembang' },
  { no: 16, nama: 'Niki Zulkarnaen', perguruan_tinggi: 'Universitas Sumatera Utara' },
  { no: 17, nama: 'Riska Amalia', perguruan_tinggi: 'UIN Ar-Raniry Banda Aceh' },
  { no: 18, nama: 'Hasan Basri', perguruan_tinggi: 'UIN Ar-Raniry Banda Aceh' },
  { no: 19, nama: 'Tanisha Firyal Hasti', perguruan_tinggi: 'UIN Siber Syekh Nurjati Cirebon' },
  { no: 20, nama: 'Marisa Wijayanti Prasetya', perguruan_tinggi: 'Universitas Brawijaya' },
  { no: 21, nama: 'Katurangga', perguruan_tinggi: 'Universitas Jenderal Soedirman' },
  { no: 22, nama: 'Aulia Prima Putri', perguruan_tinggi: 'Universitas Gadjah Mada' },
  { no: 23, nama: 'Tyas Aura Safira', perguruan_tinggi: 'Institut Seni Indonesia Padangpanjang' },
  { no: 24, nama: 'Aurenilla Sendila Argya Irasetya', perguruan_tinggi: 'Universitas Pembangunan Nasional Veteran Jawa Timur' },
  { no: 25, nama: 'Shafira Auril Rizalni', perguruan_tinggi: 'Universitas Negeri Jakarta' },
  { no: 26, nama: 'Mutiara Azzahra', perguruan_tinggi: 'UIN Syarif Hidayatullah Jakarta' },
  { no: 27, nama: 'Rizky Syahru Ramadhan', perguruan_tinggi: 'UIN Syarif Hidayatullah Jakarta' },
  { no: 28, nama: 'Nur Ramadhon', perguruan_tinggi: 'UIN Syarif Hidayatullah Jakarta' },
  { no: 29, nama: 'Hani Hardiningsih', perguruan_tinggi: 'Universitas Negeri Padang' },
  { no: 30, nama: 'Ferdiyantoro Mulyadi Guntoro', perguruan_tinggi: 'Universitas Sultan Ageng Tirtayasa' },
  { no: 31, nama: 'Nabila Syahida Siregar', perguruan_tinggi: 'Politeknik Negeri Medan' },
  { no: 32, nama: 'Umi Hani', perguruan_tinggi: 'UIN Maulana Malik Ibrahim Malang' },
  { no: 33, nama: 'Miftahul Jannah', perguruan_tinggi: 'UIN Sultan Maulana Hasanuddin Banten' },
  { no: 34, nama: 'Khumaira Al Mira Fitra', perguruan_tinggi: 'Universitas Brawijaya' },
  { no: 35, nama: 'Rofiqah Hani', perguruan_tinggi: 'UIN Syarif Hidayatullah Jakarta' },
  { no: 36, nama: 'Aura Zaskia Musyakirah', perguruan_tinggi: 'UIN Syarif Hidayatullah Jakarta' },
  { no: 37, nama: 'Miftahul Aufa', perguruan_tinggi: 'UIN Sunan Kalijaga Yogyakarta' },
  { no: 38, nama: 'Nisyatul Aini', perguruan_tinggi: 'Universitas Riau' },
  { no: 39, nama: 'Okta Ramadhan', perguruan_tinggi: 'Universitas Negeri Jakarta' },
  { no: 40, nama: "Silmi A'la Zama", perguruan_tinggi: 'UIN Syekh Wasil Kediri' },
  { no: 41, nama: 'Jihan Maghfira', perguruan_tinggi: 'UIN Ar-Raniry Banda Aceh' },
  { no: 42, nama: 'Alvia Zhahra Sasmita', perguruan_tinggi: 'UIN Sultan Maulana Hasanuddin Banten' },
];
