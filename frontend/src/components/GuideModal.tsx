import React from 'react';
import { ArrowRight, BookOpen, Compass } from 'lucide-react';
import { Button, Modal } from './ui';

type TabId = 'ringkasan' | 'lahan' | 'kompos' | 'catatan' | 'laporan' | 'efisiensi';

const STEPS: {
  num: string;
  title: string;
  desc: string;
  tab: TabId;
  action: string;
}[] = [
  {
    num: '1',
    title: 'Lihat Kondisi Kebun',
    desc: 'Klik kotak tanaman di denah untuk melihat kondisi tanah, air, dan peringatan hama/penyakit.',
    tab: 'ringkasan',
    action: 'Buka Ringkasan',
  },
  {
    num: '2',
    title: 'Cek & Uji Data Tanah',
    desc: 'Pilih salah satu tanaman lalu coba masukkan kondisi tanah baru (tersedia tombol contoh otomatis).',
    tab: 'lahan',
    action: 'Buka Lahan',
  },
  {
    num: '3',
    title: 'Cek Pupuk Organik',
    desc: 'Ketik atau pilih contoh bahan pupuk untuk melihat apakah aman untuk kebun organik (SNI 6729:2016).',
    tab: 'catatan',
    action: 'Buka Catatan',
  },
  {
    num: '4',
    title: 'Lihat Laporan & Hemat Energi',
    desc: 'Lihat dampak lingkungan, cetak PDF, dan bukti AI yang super ringan tanpa GPU.',
    tab: 'efisiensi',
    action: 'Buka Hemat Energi',
  },
];

const GLOSSARY: { term: string; meaning: string }[] = [
  {
    term: 'OPT',
    meaning: 'Organisme Pengganggu Tumbuhan — istilah pertanian untuk hama dan penyakit tanaman.',
  },
  {
    term: 'pH Tanah',
    meaning: 'Tingkat asam atau basa tanah. Sayuran organik umumnya tumbuh paling baik di pH 6,0–7,0.',
  },
  {
    term: 'N · P · K',
    meaning: 'Nutrisi utama tanah: N (Nitrogen) untuk daun, P (Fosfor) untuk akar, K (Kalium) untuk buah & daya tahan.',
  },
  {
    term: 'EC',
    meaning: 'Kadar garam atau mineral terlarut dalam tanah. Jika terlalu tinggi, akar tanaman bisa stres.',
  },
  {
    term: 'SNI 6729:2016',
    meaning: 'Standar resmi pertanian organik Indonesia yang melarang pupuk & pestisida kimia sintetik.',
  },
  {
    term: 'Termofilik (55–65 °C)',
    meaning: 'Fase panas alami saat membuat kompos untuk membunuh bibit penyakit & biji gulma.',
  },
  {
    term: 'Anomali Sensor',
    meaning: 'Lonjakan angka yang tidak wajar dari alat ukur — tanda sensor mungkin kotor atau perlu dicek.',
  },
];

export function GuideModal({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Panduan & Kamus Istilah">
      <div className="space-y-6">
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Compass className="w-4 h-4 text-moss" />
            <span>Cara Pakai dalam 4 Langkah</span>
          </div>
          <div className="space-y-2.5">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-lg border border-line bg-linen/70 p-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-pine text-linen text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    {s.num}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink">{s.title}</div>
                    <p className="text-xs text-muted mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onNavigate(s.tab);
                    onClose();
                  }}
                  className="shrink-0"
                >
                  {s.action}
                  <ArrowRight className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 pt-4 border-t border-line">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <BookOpen className="w-4 h-4 text-soil" />
            <span>Kamus Istilah Singkat</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GLOSSARY.map((item) => (
              <div key={item.term} className="rounded-lg border border-line bg-surface p-3 space-y-1">
                <div className="text-xs font-semibold text-ink">{item.term}</div>
                <p className="text-[11px] text-muted leading-relaxed">{item.meaning}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end pt-2 border-t border-line">
          <Button variant="primary" onClick={onClose}>
            Mengerti, tutup panduan
          </Button>
        </div>
      </div>
    </Modal>
  );
}
