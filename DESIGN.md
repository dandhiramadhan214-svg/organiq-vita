# Panduan Desain — OrganiQ Vita (Smart Organic Farming)

Dokumen ini mencatat referensi proyek open-source (GitHub), produk AgriTech, serta sistem desain **Botanical Editorial + AgriTech Bento** yang digunakan pada antarmuka **OrganiQ Vita**.

## Referensi GitHub & Produk

1. **`usetania/tania-core`** (GitHub, *open-source farm management* buatan Indonesia) — kartu visual area tanam, ringkasan kompos & tandon air, serta alur tugas harian kebun.
2. **`FarmBot/Farmbot-Web-App`** (GitHub) — denah kebun udara berbasis SVG interaktif dengan tekstur alur bedeng, siluet tanaman, dan telemetri spasial per bedeng.
3. **`farmOS/farmOS`** (GitHub) — struktur buku log budidaya organik dan jejak audit untuk sertifikasi.
4. **`tremorlabs/tremor`** (GitHub) — pola `<CategoryBar>` proporsi segmen, indikator rentang ideal, dan kartu metrik padat informasi.
5. **`shadcn-ui/ui`** (GitHub) — kerangka *workspace shell* dengan sidebar hangat, *view switcher* (Kartu/Tabel), ikon Lucide yang konsisten, serta *sheet drawer* samping.
6. **xFarm / CropX / Arable** — kartu ringkasan iklim mikro, *arc gauge* kelembapan tanah, dan kejelasan status di lapangan.
7. **Botanical Editorial Aesthetic** — kanvas linen hangat, sidebar *sandstone*, blok fokus *deep-pine* matte (tanpa gradien neon/ungu), warna status terakota & okr, serta perpaduan font serif editorial (**Fraunces**) dengan **Plus Jakarta Sans** dan **IBM Plex Mono**.
8. **SNI 6729:2016 (Sistem Pertanian Organik)** — aturan domain: larangan pupuk/pestisida sintetis, masa konversi 2 tahun tanaman semusim, dan kewajiban pencatatan input.

## Token Desain

| Token | Nilai | Penggunaan |
|---|---|---|
| `linen` | `#F6F4EE` | Latar belakang utama halaman |
| `sand` | `#EDE9DF` | Permukaan sidebar & elemen sekunder hangat |
| `surface` | `#FFFFFF` | Kartu Bento, tabel, modal, drawer |
| `pine` / `pine-soft` | `#1D3525` / `#2A4734` | Kartu hero status kebun matte & tombol utama |
| `pine-muted` | `#B8C9BC` | Teks sekunder di atas permukaan `pine` |
| `ink` | `#1C1B18` | Teks utama dan angka kunci |
| `muted` | `#68645D` | Label sekunder, catatan, rentang ideal |
| `line` | `#E3DED3` | Border hairline 1px dan pemisah |
| `moss` / `moss-soft` | `#3E6234` / `#EAF1E6` | Status Baik / Rendah / Sesuai |
| `ochre` / `ochre-soft` | `#B4690E` / `#FBF1DF` | Status Perlu perhatian / Sedang / Perlu cek |
| `brick` / `brick-soft` | `#BC3F2B` / `#FCEBE8` | Status Kritis / Tinggi / Tidak sesuai |
| `soil` / `soil-soft` | `#7A5434` / `#F4EDE6` | Penanda area & kartu kompos |

- **Tipografi (self-hosted via `@fontsource`):**
  - `Fraunces` (500, 600): wordmark, judul halaman, dan angka kunci hero.
  - `Plus Jakarta Sans` (400, 500, 600): teks UI, navigasi, tombol, tabel.
  - `IBM Plex Mono` (400, 500, `tabular-nums`): seluruh angka sensor, ukuran, dan metrik (`id-ID`).
- **Sudut & elevasi:** `rounded-lg` (8px) untuk kontrol/sub-blok, `rounded-xl` (12px) untuk kartu Bento, border hairline `1px solid #E3DED3`, serta `shadow-card` tipis (`0 1px 2px rgba(28,27,24,0.04)`).
- **Navigasi:** sidebar kiri `sand` (`w-60`) dengan logo botani **OrganiQ Vita**, ikon Lucide, indikator jumlah tugas/anomali, dan kartu informasi lokasi kebun. Responsif menjadi topbar + drawer di layar kecil.

## Prinsip Kualitas & Kejujuran Data

- Tanpa neon glow, tanpa gradien ungu/indigo, tanpa emoji, tanpa bubble chatbot mengambang, tanpa kata promosi berlebihan.
- Prediksi model selalu diberi label **"Perkiraan"** dengan nama algoritma dan tingkat keyakinan.
- Setiap estimasi keberlanjutan menyertakan dasar/asumsi perhitungannya.
- Catatan lapangan *"Hasil model perlu diverifikasi di lapangan."* ditampilkan pada panel hasil model.
