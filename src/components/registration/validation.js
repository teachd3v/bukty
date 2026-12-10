// Shared step validation & document slots configuration for RegistrationFormModal

export function getDocSlots(isMaba) {
  return [
    { key: 'bio', no: '1', name: 'Biodata Diri (CV / Resume) *', isRequired: true },
    { key: 'krs', no: '2', name: 'Surat Keterangan Aktif Kuliah atau Bukti KRS *', isRequired: true },
    { key: 'rumahDepan', no: '3', name: 'Foto Rumah (Tampak Depan) *', isRequired: true },
    { key: 'rumahTamu', no: '4', name: 'Foto Rumah (Ruang Tamu) *', isRequired: true },
    { key: 'rumahSamping', no: '5', name: 'Foto Rumah (Tampak Samping) *', isRequired: true },
    {
      key: 'khs',
      no: '6',
      name: isMaba ? 'Scan Rapor Terakhir (Mahasiswa Baru) *' : 'Scan KHS Terakhir (Mahasiswa Aktif) *',
      isRequired: true,
    },
    { key: 'ktp', no: '7', name: 'Scan KTP *', isRequired: true },
    {
      key: 'ktm',
      no: '8',
      name: isMaba ? 'Scan Kartu Pelajar (Mahasiswa Baru) *' : 'Scan KTM (Mahasiswa Aktif) *',
      isRequired: true,
    },
    { key: 'sktm', no: '9', name: 'Surat Keterangan Tidak Mampu (SKTM) Kelurahan/Desa *', isRequired: true },
    { key: 'kk', no: '10', name: 'Scan Kartu Keluarga (KK) *', isRequired: true },
    { key: 'prestasi1', no: '11a', name: 'Dokumen Prestasi 1 (Opsional / Jika Ada)', isRequired: false },
    { key: 'prestasi2', no: '11b', name: 'Dokumen Prestasi 2 (Opsional / Jika Ada)', isRequired: false },
    { key: 'prestasi3', no: '11c', name: 'Dokumen Prestasi 3 (Opsional / Jika Ada)', isRequired: false },
    { key: 'esai', no: '12', name: 'Esai (1.000–1.500 Kata, Times New Roman 12, Spasi 1,5) *', isRequired: true },
    { key: 'slipUkt', no: '13', name: 'Bukti Tagihan / Slip UKT dari Kampus *', isRequired: true },
    { key: 'suratYatim', no: '14', name: 'Surat Kematian Orang Tua / Keterangan Yatim (Opsional)', isRequired: false },
  ];
}

export function validateRegistrationStep(step, formData) {
  const errors = [];
  const isMahasiswaBaru = formData.statusMahasiswa === 'Mahasiswa Baru';

  if (step === 1) {
    if (!formData.nama || !formData.nama.trim()) errors.push('Nama Lengkap wajib diisi sesuai KTP.');
    if (!formData.nik || !/^\d{16}$/.test(formData.nik.trim())) errors.push('NIK (No. KTP) wajib 16 digit angka.');
    if (!formData.ttl || !formData.ttl.trim()) errors.push('Tempat, Tanggal Lahir wajib diisi.');
    if (!formData.gender) errors.push('Jenis Kelamin wajib dipilih.');
    if (!formData.agama) errors.push('Agama wajib dipilih.');
    if (!formData.provinsi) errors.push('Provinsi wajib dipilih.');
    if (!formData.alamatDomisili || !formData.alamatDomisili.trim()) errors.push('Alamat Domisili Lengkap wajib diisi.');
    if (!formData.noHp || !formData.noHp.trim()) errors.push('No. HP / WhatsApp Aktif wajib diisi.');
    if (!formData.email || !formData.email.includes('@')) errors.push('Alamat Email Aktif tidak valid.');
    if (
      !formData.instagram ||
      (!formData.instagram.startsWith('http://') && !formData.instagram.startsWith('https://'))
    ) {
      errors.push('Akun Instagram wajib berupa tautan URL (contoh: https://www.instagram.com/username).');
    }
    if (!formData.followSosmed) errors.push('Konfirmasi follow @dompetdhuafa & @greatedunesia wajib dipilih.');
  } else if (step === 2) {
    if (!formData.statusMahasiswa) errors.push('Status Mahasiswa wajib dipilih.');
    if (!formData.jenisPt) errors.push('Jenis Perguruan Tinggi wajib dipilih.');
    if (!formData.perguruanTinggi || !formData.perguruanTinggi.trim()) errors.push('Nama Perguruan Tinggi wajib diisi.');
    if (!formData.fakultasProdi || !formData.fakultasProdi.trim()) errors.push('Fakultas / Program Studi wajib diisi.');
    if (!formData.jenjang) errors.push('Jenjang Pendidikan (S1 / D4) wajib dipilih.');
    if (!formData.semester) errors.push('Semester Saat Ini wajib diisi.');
    if (!isMahasiswaBaru && (!formData.nim || !formData.nim.trim())) errors.push('Nomor Induk Mahasiswa (NIM) wajib diisi.');
    if (!formData.ipk || !formData.ipk.trim()) {
      errors.push(isMahasiswaBaru ? 'Rata-rata Nilai Rapor wajib diisi.' : 'IPK Terakhir wajib diisi.');
    }
    if (!formData.tahunKelulusan) errors.push('Perkiraan Tahun Kelulusan wajib diisi.');
    if (!formData.nominalUkt || formData.nominalUkt === '0') errors.push('Nominal UKT per semester wajib diisi.');
    if (!formData.statusUkt) errors.push('Status Pembayaran UKT Semester Ini wajib dipilih.');
    if (formData.statusUkt === 'Belum Dibayarkan') {
      if (!formData.kendalaUkt || !formData.kendalaUkt.trim()) errors.push('Kendala pembayaran UKT wajib dijelaskan.');
      if (!formData.upayaUkt || !formData.upayaUkt.trim()) errors.push('Upaya mengatasi kendala UKT wajib dijelaskan.');
    }
    if (!formData.pernahBeasiswaUkt) errors.push('Riwayat bantuan/beasiswa UKT sebelumnya wajib dipilih.');
    if (!formData.sedangBeasiswaLain) errors.push('Status penerima beasiswa/bantuan pendidikan lain saat ini wajib dipilih.');
  } else if (step === 3) {
    if (!formData.statusYatim) errors.push('Status Orang Tua (Yatim / Yatim Piatu / Lengkap) wajib dipilih.');
    if (!formData.namaOrtu || !formData.namaOrtu.trim()) errors.push('Nama Orang Tua / Wali wajib diisi.');
    if (!formData.pekerjaanOrtu || !formData.pekerjaanOrtu.trim()) errors.push('Pekerjaan Orang Tua / Wali wajib diisi.');
    if (!formData.penghasilanOrtu || formData.penghasilanOrtu === '0') errors.push('Penghasilan Orang Tua / Bulan wajib diisi.');
    if (!formData.jumlahTanggungan) errors.push('Jumlah Tanggungan Keluarga wajib diisi.');
    if (!formData.kondisiPekerjaan) errors.push('Kondisi pekerjaan orang tua/wali saat ini wajib dipilih.');
    if (!formData.statusRumah) errors.push('Status Rumah Tinggal wajib dipilih.');
    if (!formData.kondisiKhusus) errors.push('Kondisi khusus keluarga wajib dipilih.');
    if (!formData.pengalamanSosial || !formData.pengalamanSosial.trim()) {
      errors.push('Pengalaman aktivitas sosial berdampak bagi masyarakat wajib diisi.');
    }
    if (!formData.bersediaProgramSosial) {
      errors.push('Kesediaan dilibatkan dalam program sosial Dompet Dhuafa wajib dipilih.');
    }
    if (!formData.bersediaPublikasi) {
      errors.push('Kesediaan publikasi media sosial Dompet Dhuafa wajib dipilih.');
    }
  } else if (step === 4) {
    const requiredDocs = [
      { key: 'bio', name: 'Biodata Diri (CV / Resume)' },
      { key: 'krs', name: 'Surat Keterangan Aktif Kuliah / Bukti KRS' },
      { key: 'rumahDepan', name: 'Foto Rumah (Tampak Depan)' },
      { key: 'rumahTamu', name: 'Foto Rumah (Ruang Tamu)' },
      { key: 'rumahSamping', name: 'Foto Rumah (Tampak Samping)' },
      { key: 'khs', name: isMahasiswaBaru ? 'Scan Rapor Terakhir (Mahasiswa Baru)' : 'Scan KHS Terakhir' },
      { key: 'ktp', name: 'Scan KTP' },
      { key: 'ktm', name: isMahasiswaBaru ? 'Scan Kartu Pelajar (Mahasiswa Baru)' : 'Scan KTM' },
      { key: 'sktm', name: 'Surat Keterangan Tidak Mampu (SKTM)' },
      { key: 'kk', name: 'Scan Kartu Keluarga (KK)' },
      { key: 'esai', name: 'Esai (1.000–1.500 Kata, TNR 12, Spasi 1,5)' },
      { key: 'slipUkt', name: 'Bukti Tagihan / Slip UKT dari Kampus' },
    ];

    const anyUploading = Object.values(formData.uploadedFiles || {}).some((f) => f && f.isUploading);
    if (anyUploading) {
      errors.push('Mohon tunggu hingga seluruh berkas selesai diunggah ke server sebelum melanjutkan.');
    }

    requiredDocs.forEach((d) => {
      const f = formData.uploadedFiles[d.key];
      if (!f) {
        errors.push(`Berkas Wajib Belum Diunggah: ${d.name}`);
      } else if (!f.isUploading && (f.uploadError || !f.fileUrl || f.fileUrl === '#')) {
        errors.push(`Berkas gagal terunggah ke server (silakan pilih ulang file): ${d.name}`);
      }
    });

    const optionalDocs = [
      { key: 'prestasi1', name: 'Dokumen Prestasi 1' },
      { key: 'prestasi2', name: 'Dokumen Prestasi 2' },
      { key: 'prestasi3', name: 'Dokumen Prestasi 3' },
      { key: 'suratYatim', name: 'Surat Kematian Orang Tua / Keterangan Yatim' },
    ];
    optionalDocs.forEach((d) => {
      const f = formData.uploadedFiles[d.key];
      if (f && !f.isUploading && (f.uploadError || !f.fileUrl || f.fileUrl === '#')) {
        errors.push(`Berkas opsional gagal terunggah ke server (silakan pilih ulang file): ${d.name}`);
      }
    });
  }

  return errors;
}
