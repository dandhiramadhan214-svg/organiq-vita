# OrganiQ Vita — Smart Organic Farming

Prototipe aplikasi web **UAS Individu** untuk tema **Smart Organic Farming** dengan pendekatan **Green Computing & Sustainable AI**. Studi kasus mencakup satu kebun sayur organik (**Kebun Organik Cikole, Lembang, Kab. Bandung Barat, ±1.250 mdpl**) yang terdiri dari 8 blok bedeng (`A1`–`A4`, `B1`–`B4`) dan 3 tumpukan kompos (`K1`–`K3`).

Panduan tampilan dan referensi desain dicatat di [DESIGN.md](DESIGN.md).

---

## 1. Pemetaan Ketentuan UAS (Slide 14 PDF)

| No | Ketentuan UAS | Penerapan pada OrganiQ Vita |
|---|---|---|
| 1 | **Platform** | Aplikasi web responsif (React + Vite + TypeScript + Tailwind CSS + Recharts). |
| 2 | **Konsep Utama** | **Green Computing & Sustainable AI**: 4 model kecil CPU-only, inferensi berbasis event, hasil disimpan & dipakai ulang, cache in-memory, kompresi HTTP GZip, SQLite embedded, font di-host lokal, dan code splitting per halaman. |
| 3 | **Fitur Aplikasi** | **Ringkasan** (denah SVG kebun + daftar tugas), **Lahan** (tabel, drawer detail, input pembacaan, impor CSV), **Kompos** (kurva suhu termofilik & jadwal balik), **Catatan Budidaya** (jejak audit SNI 6729 + cek kepatuhan langsung), **Laporan** (cetak PDF & ekspor CSV), dan **Efisiensi**. |
| 4 | **Implementasi AI** | 1) Klasifikasi status kesehatan tanah (`RandomForestClassifier`), 2) Klasifikasi risiko OPT (`RandomForestClassifier`), 3) Perkiraan hasil panen (`RandomForestRegressor`), 4) Deteksi anomali/kesalahan sensor (`IsolationForest` + aturan lonjakan probe). |
| 5 | **Aspek Keberlanjutan** | Penghematan air irigasi, pemanfaatan kompos untuk menggantikan pupuk sintetis, pengolahan limbah organik menjadi kompos, serta kepatuhan larangan pestisida sintetis sesuai **SNI 6729:2016**. |
| 6 | **Hasil Akhir** | Prototipe web fullstack yang dapat didemonstrasikan dengan data simulasi realistis (seluruh tanggal relatif terhadap hari ini). |
| 7 | **Evaluasi** | Halaman **Laporan** dan **Efisiensi** menyajikan tabel dampak lingkungan beserta asumsi, ukuran model terukur (KB), latensi inferensi, pengurangan payload GZip, cache hit rate, dan perbandingan ilustratif. |

---

## 2. Kerangka Mini Project (Slide 13 PDF)

- **Masalah:** Budidaya organik tidak boleh menggunakan pupuk atau pestisida sintetis sehingga sangat bergantung pada keseimbangan nutrisi tanah, kematangan kompos, deteksi dini risiko OPT, dan pencatatan jejak audit sertifikasi SNI 6729.
- **Data Input:** Pembacaan sensor tanah & iklim (kelembapan, suhu tanah, pH, EC, N-P-K, suhu/kelembapan udara, basah daun, hujan 7 hari), pengukuran suhu/kelembapan/C:N kompos, serta catatan kegiatan dan input kebun.
- **Proses AI:** 4 model scikit-learn CPU-only terkompresi (`joblib compress=3`) yang berjalan hanya saat data masuk (*event-driven*), dipadukan dengan aturan agronomi organik yang transparan.
- **Output:** Denah status kebun, daftar tindakan *"Perlu dikerjakan"*, rekomendasi pemupukan/irigasi/pengendalian OPT hayati, pemeriksaan kepatuhan input SNI 6729, serta laporan bulanan siap cetak PDF dan ekspor CSV untuk LSO.
- **Dampak:** Menghemat air irigasi, menghindari emisi pupuk sintetis dan metana limbah TPA, mempermudah audit organik, serta menjaga jejak energi komputasi tetap minimal.

---

## 3. Arsitektur 5 Lapisan

```mermaid
flowchart TD
    A["1. Sensor tanah/iklim & catatan petani\n(Input manual, simulasi, impor CSV)"] --> B["2. FastAPI validasi & SQLite\n(organic_farm.db, skema Pydantic)"]
    B --> C["3. 4 model CPU + aturan agronomi\n• RandomForest status tanah\n• RandomForest risiko OPT\n• RandomForest perkiraan panen\n• IsolationForest anomali sensor"]
    C --> D["4. REST API GZip + cache\n(Cache in-memory berbasis db_version, hasil disimpan di tabel blocks)"]
    D --> E["5. Dashboard web & tindakan lapangan\n(Denah SVG, tugas harian, kompos, jejak audit SNI 6729, laporan PDF/CSV)"]
```

---

## 4. Akun Demo Login

| Peran | Nama | Email | Kata sandi |
|---|---|---|---|
| Pengelola Kebun | Raka Pratama | `pengelola@cikole.id` | `organiq2026` |
| Petugas Lapangan | Siti Aminah | `petugas@cikole.id` | `lapangan2026` |

## 5. Cara Menjalankan Lokal

### Cara Cepat (Windows PowerShell)
```powershell
.\run-demo.ps1
```

### Cara Manual (2 Terminal)

**Terminal 1 — Backend (FastAPI):**
```powershell
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
Dokumentasi API tersedia di `http://127.0.0.1:8000/docs`.

**Terminal 2 — Frontend (React + Vite):**
```powershell
cd frontend
npm install
npm run dev
```
Buka browser di `http://localhost:5173`.

## 6. Deploy Gratis ke Vercel (Tanpa Kartu Kredit / Visa)

Proyek ini sudah dilengkapi `vercel.json`, `api/index.py`, dan `requirements.txt` ringan. Bobot 4 model `scikit-learn` diekspor ke `backend/models/forest_weights.json` dan dijalankan dengan **pure-Python** (tanpa `numpy`/`scipy`), sehingga ukuran fungsi serverless sangat kecil dan cepat.

1. Upload folder proyek ini ke repository **GitHub** baru.
2. Buka **https://vercel.com**, login dengan GitHub (paket **Hobby / Gratis** tidak memerlukan Visa).
3. Klik **Add New → Project**, pilih repository tersebut.
4. Biarkan pengaturan default (otomatis terbaca dari `vercel.json`), lalu klik **Deploy**.
5. Setelah selesai, Vercel memberikan URL online (`https://nama-proyek.vercel.app`).

*(Opsional)* Anda dapat menambahkan Environment Variable `ORGANIQ_AUTH_SECRET` di pengaturan Vercel untuk mengganti kunci token bawaan.

---

> **Catatan:** Pada Vercel (serverless), basis data SQLite disimpan sementara di `/tmp/organiq_vita_data/organic_farm.db` dan otomatis terisi ulang data awal yang rapi saat instance *cold start*. Data sensor, kompos, dan catatan budidaya bawaan merupakan **data simulasi** untuk keperluan demonstrasi akademik. Hasil model perlu diverifikasi di lapangan.
