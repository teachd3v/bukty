// Cloudflare Pages Function: POST /api/register (BUKTY 2026 with Full Validation, Anti-Duplicate & Deadline Enforcement)
import { toWibIso } from '../../shared/buktyScoring.js';
import { errorResponse, jsonResponse } from '../lib/http.js';
import { generateRegId, validateRegistrationInput } from '../lib/validation.js';

export async function onRequestPost({ request, env }) {
  try {
    let data;
    try {
      data = await request.json();
    } catch {
      return jsonResponse({ success: false, message: 'Format data pendaftaran tidak valid.' }, 400);
    }

    // Automatic Deadline Enforcement (dynamic from D1 announcements table, fallback to 25 Nov 2026 23:59 WIB)
    let deadlineIso = '2026-11-25T23:59:59+07:00';
    if (env && env.DB) {
      try {
        const cfg = await env.DB.prepare(`SELECT registration_deadline FROM announcements WHERE id = 1`).first();
        if (cfg && cfg.registration_deadline) {
          deadlineIso = toWibIso(cfg.registration_deadline, deadlineIso, '59');
        }
      } catch {
        // Use default deadline if table/row unavailable
      }
    }

    const now = Date.now();
    const deadline = new Date(deadlineIso).getTime();
    if (!Number.isNaN(deadline) && now >= deadline) {
      return jsonResponse(
        {
          success: false,
          message:
            'Pendaftaran program BUKTY (Bantuan UKT Yatim) telah resmi ditutup sesuai batas jadwal yang ditetapkan panitia.',
        },
        403
      );
    }

    // Complete server-side input validation
    const validation = validateRegistrationInput(data);
    if (!validation.valid) {
      return jsonResponse(
        {
          success: false,
          message: validation.errors[0] || 'Data pendaftaran tidak lengkap atau tidak valid.',
          errors: validation.errors,
        },
        400
      );
    }

    // Always generate regId and submittedAt on server
    const regId = generateRegId();
    const submittedAt = new Date().toISOString();

    const cleanNik = String(data.nik).trim();
    const cleanNim = String(data.nim || '').trim();
    const cleanEmail = String(data.email || '').trim();

    if (env && env.DB) {
      // Check Duplicate NIK / NIM / Email in D1 Database
      const existing = await env.DB.prepare(`
        SELECT id, nama, nik, nim FROM registrations
        WHERE nik = ? OR (nim = ? AND nim != '') OR (LOWER(email) = LOWER(?) AND email != '')
        LIMIT 1
      `)
        .bind(cleanNik, cleanNim, cleanEmail)
        .first();

      if (existing) {
        return jsonResponse(
          {
            success: false,
            isDuplicate: true,
            message: `Pendaftaran dengan NIK (${cleanNik}), NIM (${cleanNim || '-'}), atau Email ini sudah terdaftar sebelumnya dalam sistem BUKTY!`,
          },
          409
        );
      }

      try {
        await env.DB.prepare(`
          INSERT INTO registrations (
            reg_id, submitted_at, nama, nik, ttl, gender, agama, provinsi,
            alamat_domisili, alamat_ktp, no_hp, email, instagram, follow_sosmed,
            status_mahasiswa, jenis_pt, perguruan_tinggi, fakultas_prodi, jenjang, semester, nim, ipk, tahun_kelulusan,
            nominal_ukt, status_ukt, kendala_ukt, upaya_ukt, pernah_beasiswa_ukt,
            detail_beasiswa_ukt_lama, sedang_beasiswa_lain, detail_beasiswa_lain, prestasi_text,
            nomor_rekening, bank_rekening, atas_nama_rekening,
            status_yatim, nama_ortu, pekerjaan_ortu, penghasilan_ortu, jumlah_tanggungan,
            kondisi_pekerjaan, status_rumah, kondisi_khusus,
            pengalaman_sosial, bersedia_program_sosial, bersedia_publikasi,
            uploaded_files_json, status_seleksi
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?,
            ?, 'Pending'
          )
        `)
          .bind(
            regId,
            submittedAt,
            String(data.nama ?? '').trim(),
            cleanNik,
            String(data.ttl ?? '').trim(),
            String(data.gender ?? '').trim(),
            String(data.agama ?? '').trim(),
            String(data.provinsi ?? '').trim(),
            String(data.alamatDomisili ?? '').trim(),
            String(data.alamatKtp ?? '').trim(),
            String(data.noHp ?? '').trim(),
            cleanEmail,
            String(data.instagram ?? '').trim(),
            String(data.followSosmed ?? '').trim(),
            String(data.statusMahasiswa ?? 'Mahasiswa Aktif').trim(),
            String(data.jenisPt ?? 'PTN').trim(),
            String(data.perguruanTinggi ?? '').trim(),
            String(data.fakultasProdi ?? '').trim(),
            String(data.jenjang ?? 'S1').trim(),
            String(data.semester ?? '').trim(),
            cleanNim,
            String(data.ipk ?? '').trim(),
            String(data.tahunKelulusan ?? '').trim(),
            String(data.nominalUkt ?? '').trim(),
            String(data.statusUkt ?? '').trim(),
            String(data.kendalaUkt ?? '').trim(),
            String(data.upayaUkt ?? '').trim(),
            String(data.pernahBeasiswaUkt ?? '').trim(),
            String(data.detailBeasiswaUktLama ?? '').trim(),
            String(data.sedangBeasiswaLain ?? '').trim(),
            String(data.detailBeasiswaLain ?? '').trim(),
            String(data.prestasiText ?? '').trim(),
            String(data.nomorRekening ?? '').trim(),
            String(data.bankRekening ?? '').trim(),
            String(data.atasNamaRekening ?? '').trim(),
            String(data.statusYatim ?? 'Yatim').trim(),
            String(data.namaOrtu ?? '').trim(),
            String(data.pekerjaanOrtu ?? '').trim(),
            String(data.penghasilanOrtu ?? '').trim(),
            String(data.jumlahTanggungan ?? '').trim(),
            String(data.kondisiPekerjaan ?? '').trim(),
            String(data.statusRumah ?? '').trim(),
            String(data.kondisiKhusus ?? '').trim(),
            String(data.pengalamanSosial ?? '').trim(),
            String(data.bersediaProgramSosial ?? 'Ya').trim(),
            String(data.bersediaPublikasi ?? 'Ya').trim(),
            JSON.stringify(data.uploadedFiles || {})
          )
          .run();
      } catch (insertErr) {
        const msg = String(insertErr?.message || '');
        if (/UNIQUE constraint failed/i.test(msg)) {
          return jsonResponse(
            {
              success: false,
              isDuplicate: true,
              message: `Pendaftaran dengan NIK (${cleanNik}) atau Email ini sudah terdaftar sebelumnya dalam sistem BUKTY!`,
            },
            409
          );
        }
        throw insertErr;
      }
    }

    return jsonResponse({
      success: true,
      regId,
      submittedAt,
      message: 'Pendaftaran BUKTY berhasil tersimpan di server.',
    });
  } catch (err) {
    return errorResponse(500, 'Terjadi kesalahan saat menyimpan pendaftaran.', err, {
      event: 'register_post_error',
    });
  }
}
