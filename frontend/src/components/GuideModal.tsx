import React from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Button, Modal } from './ui';

type TabId = 'ringkasan' | 'lahan' | 'gis' | 'kompos' | 'catatan' | 'laporan' | 'efisiensi';

const SHORTCUTS: { label: string; tab: TabId }[] = [
  { label: 'Ringkasan', tab: 'ringkasan' },
  { label: 'Lahan', tab: 'lahan' },
  { label: 'Peta GIS & AI', tab: 'gis' },
  { label: 'Kompos', tab: 'kompos' },
  { label: 'Catatan', tab: 'catatan' },
  { label: 'Efisiensi AI', tab: 'efisiensi' },
];

const GLOSSARY: { term: string; meaning: string }[] = [
  {
    term: 'OPT',
    meaning: 'Organisme Pengganggu Tumbuhan (hama & penyakit tanaman).',
  },
  {
    term: 'pH Tanah',
    meaning: 'Tingkat asam atau basa tanah. Ideal untuk sayur: 6,0–7,0.',
  },
  {
    term: 'N · P · K',
    meaning: 'Nutrisi utama tanah: N (daun), P (akar), K (buah & daya tahan).',
  },
  {
    term: 'EC',
    meaning: 'Kadar mineral/garam terlarut dalam tanah.',
  },
  {
    term: 'SNI 6729:2016',
    meaning: 'Standar pertanian organik Indonesia (tanpa pupuk/pestisida kimia sintetis).',
  },
  {
    term: 'Termofilik (55–65 °C)',
    meaning: 'Fase panas kompos untuk mematikan bibit penyakit & biji gulma secara alami.',
  },
  {
    term: 'Anomali Sensor',
    meaning: 'Angka lonjakan tidak wajar yang menandakan alat sensor perlu dicek.',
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
    <Modal open={open} onClose={onClose} title="Bantuan & Istilah">
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <BookOpen className="w-3.5 h-3.5 text-soil" />
            <span>Kamus Istilah</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {GLOSSARY.map((item) => (
              <div key={item.term} className="rounded-lg border border-line bg-linen/60 p-2.5 space-y-0.5">
                <div className="text-xs font-semibold text-ink">{item.term}</div>
                <p className="text-[11px] text-muted leading-snug">{item.meaning}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-line space-y-2">
          <div className="text-xs font-medium text-muted">Lompat ke halaman:</div>
          <div className="flex flex-wrap gap-1.5">
            {SHORTCUTS.map((s) => (
              <Button
                key={s.tab}
                size="sm"
                variant="secondary"
                onClick={() => {
                  onNavigate(s.tab);
                  onClose();
                }}
              >
                {s.label}
                <ArrowRight className="w-3 h-3" />
              </Button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
