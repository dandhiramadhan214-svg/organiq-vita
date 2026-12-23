import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Cpu,
  Droplets,
  Layers,
  MapPin,
  RefreshCw,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { Badge, Button, Card, Field, Input, Select, StatusDot, pestTone, soilTone } from '../components/ui';
import { fmtNum, fmtShortDate } from '../format';
import type { AiPredictResult, CropType, PestRisk, SoilStatus } from '../types';

const CROPS: CropType[] = [
  'Selada', 'Pakcoy', 'Bayam', 'Kangkung', 'Tomat', 'Cabai Rawit', 'Wortel', 'Brokoli',
];

interface FarmPreset {
  name: string;
  region: string;
  lat: number;
  lon: number;
  elevation: string;
}

const PRESETS: FarmPreset[] = [
  { name: 'Cikole, Lembang', region: 'Jawa Barat', lat: -6.7985, lon: 107.648, elevation: '1.250 mdpl' },
  { name: 'Ciwidey, Bandung', region: 'Jawa Barat', lat: -7.0956, lon: 107.4497, elevation: '1.200 mdpl' },
  { name: 'Batu, Malang', region: 'Jawa Timur', lat: -7.87, lon: 112.524, elevation: '950 mdpl' },
  { name: 'Dieng, Wonosobo', region: 'Jawa Tengah', lat: -7.2055, lon: 109.9082, elevation: '2.000 mdpl' },
  { name: 'Berastagi, Karo', region: 'Sumatera Utara', lat: 3.1853, lon: 98.5049, elevation: '1.300 mdpl' },
];

interface RainDay {
  date: string;
  mm: number;
}

interface WeatherSnapshot {
  source: 'live' | 'offline';
  airTemp: number;
  airHumidity: number;
  rain7d: number;
  leafWetnessH: number;
  soilTempEst: number;
  soilMoistureEst: number;
  dailyRain: RainDay[];
  fetchedAt: string;
}

const FALLBACK_WEATHER: WeatherSnapshot = {
  source: 'offline',
  airTemp: 21.8,
  airHumidity: 83,
  rain7d: 48,
  leafWetnessH: 7,
  soilTempEst: 20.5,
  soilMoistureEst: 62,
  dailyRain: [
    { date: 'H-7', mm: 6.2 },
    { date: 'H-6', mm: 11.4 },
    { date: 'H-5', mm: 3.5 },
    { date: 'H-4', mm: 8.8 },
    { date: 'H-3', mm: 12.1 },
    { date: 'H-2', mm: 4.0 },
    { date: 'H-1', mm: 2.0 },
  ],
  fetchedAt: 'Estimasi offline',
};

const CUSTOM_PIN_ICON = L.divIcon({
  className: 'organiq-gis-pin',
  html: `<svg viewBox="0 0 32 42" width="32" height="42" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 1C7.7 1 1 7.7 1 16c0 10.7 15 25 15 25s15-14.3 15-25C31 7.7 24.3 1 16 1z" fill="#1D3525" stroke="#F6F4EE" stroke-width="2.2"/>
    <circle cx="16" cy="15.5" r="5.5" fill="#A7C99E"/>
  </svg>`,
  iconSize: [32, 42],
  iconAnchor: [16, 42],
});

function ProbBar({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-ink">{label}</span>
        <span className="font-mono tabular-nums text-muted font-medium">{fmtNum(value, 1)}%</span>
      </div>
      <div className="h-2 rounded-full bg-sand overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export default function GisAi() {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lon: number }>({
    lat: PRESETS[0].lat,
    lon: PRESETS[0].lon,
  });
  const [locationName, setLocationName] = useState<string>(PRESETS[0].name);
  const [layerMode, setLayerMode] = useState<'satelit' | 'peta'>('satelit');

  const [weather, setWeather] = useState<WeatherSnapshot>(FALLBACK_WEATHER);
  const [loadingWeather, setLoadingWeather] = useState<boolean>(false);

  // Soil & crop inputs
  const [crop, setCrop] = useState<CropType>('Tomat');
  const [areaM2, setAreaM2] = useState<number>(100);
  const [soilMoisture, setSoilMoisture] = useState<number>(62);
  const [ph, setPh] = useState<number>(6.4);
  const [nitrogen, setNitrogen] = useState<number>(68);
  const [phosphorus, setPhosphorus] = useState<number>(34);
  const [potassium, setPotassium] = useState<number>(145);

  const [result, setResult] = useState<AiPredictResult | null>(null);
  const [runningAi, setRunningAi] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const runPrediction = useCallback(
    async (opts: {
      locName: string;
      cropVal: CropType;
      areaVal: number;
      moistVal: number;
      phVal: number;
      nVal: number;
      pVal: number;
      kVal: number;
      w: WeatherSnapshot;
    }) => {
      setRunningAi(true);
      setError(null);
      try {
        const res = await api.predictAi({
          location_name: opts.locName,
          crop: opts.cropVal,
          area_m2: opts.areaVal,
          soil_moisture: opts.moistVal,
          soil_temp: opts.w.soilTempEst,
          air_temp: opts.w.airTemp,
          air_humidity: opts.w.airHumidity,
          ph: opts.phVal,
          ec: 1.0,
          n: opts.nVal,
          p: opts.pVal,
          k: opts.kVal,
          leaf_wetness_h: opts.w.leafWetnessH,
          rain_7d: opts.w.rain7d,
        });
        setResult(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal menjalankan analisis AI.');
      } finally {
        setRunningAi(false);
      }
    },
    [],
  );

  const fetchWeatherAndAnalyze = useCallback(
    async (lat: number, lon: number, locName: string) => {
      setLoadingWeather(true);
      let snap: WeatherSnapshot = FALLBACK_WEATHER;
      try {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
          `&current=temperature_2m,relative_humidity_2m,precipitation` +
          `&hourly=soil_temperature_0cm,soil_moisture_0_to_1cm` +
          `&daily=precipitation_sum&past_days=7&forecast_days=1&timezone=auto`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Open-Meteo unavailable');
        const json = await res.json();

        const airTemp = Number(json?.current?.temperature_2m ?? 22);
        const airHumidity = Number(json?.current?.relative_humidity_2m ?? 80);

        const times: string[] = Array.isArray(json?.daily?.time) ? json.daily.time : [];
        const precips: number[] = Array.isArray(json?.daily?.precipitation_sum) ? json.daily.precipitation_sum : [];
        const dailyRain: RainDay[] = times.slice(0, 7).map((t, idx) => ({
          date: fmtShortDate(t),
          mm: Number(precips[idx] ?? 0),
        }));
        const rain7d = Number(dailyRain.reduce((s, d) => s + d.mm, 0).toFixed(1));

        const soilTemps: (number | null)[] = Array.isArray(json?.hourly?.soil_temperature_0cm)
          ? json.hourly.soil_temperature_0cm
          : [];
        const soilMoists: (number | null)[] = Array.isArray(json?.hourly?.soil_moisture_0_to_1cm)
          ? json.hourly.soil_moisture_0_to_1cm
          : [];
        const lastSoilTemp = [...soilTemps].reverse().find((v) => typeof v === 'number');
        const lastSoilMoist = [...soilMoists].reverse().find((v) => typeof v === 'number');

        const soilTempEst = typeof lastSoilTemp === 'number' ? Number(lastSoilTemp.toFixed(1)) : 20.5;
        // Convert volumetric m3/m3 (typical range 0.05..0.50) to practical % scale
        const soilMoistureEst =
          typeof lastSoilMoist === 'number'
            ? Math.max(15, Math.min(95, Math.round((lastSoilMoist / 0.45) * 100)))
            : 60;
        const leafWetnessH = Math.min(16, Math.max(1, Math.round((airHumidity - 55) / 5 + rain7d / 25)));

        snap = {
          source: 'live',
          airTemp: Number(airTemp.toFixed(1)),
          airHumidity: Math.round(airHumidity),
          rain7d,
          leafWetnessH,
          soilTempEst,
          soilMoistureEst,
          dailyRain,
          fetchedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        };
      } catch {
        snap = { ...FALLBACK_WEATHER };
      } finally {
        setWeather(snap);
        setSoilMoisture(snap.soilMoistureEst);
        setLoadingWeather(false);
      }

      await runPrediction({
        locName,
        cropVal: crop,
        areaVal: areaM2,
        moistVal: snap.soilMoistureEst,
        phVal: ph,
        nVal: nitrogen,
        pVal: phosphorus,
        kVal: potassium,
        w: snap,
      });
    },
    [areaM2, crop, nitrogen, ph, phosphorus, potassium, runPrediction],
  );

  // Store latest click handler ref so Leaflet listener never goes stale
  const clickHandlerRef = useRef(fetchWeatherAndAnalyze);
  clickHandlerRef.current = fetchWeatherAndAnalyze;

  // Mount Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [PRESETS[0].lat, PRESETS[0].lon],
      zoom: 12,
      zoomControl: true,
    });

    const satLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { attribution: 'Tiles © Esri', maxZoom: 18 },
    ).addTo(map);
    tileRef.current = satLayer;

    const marker = L.marker([PRESETS[0].lat, PRESETS[0].lon], { icon: CUSTOM_PIN_ICON }).addTo(map);
    markerRef.current = marker;

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      const name = `Titik GIS (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
      setCoords({ lat, lon: lng });
      setLocationName(name);
      void clickHandlerRef.current(lat, lng, name);
    });

    mapRef.current = map;

    // Initial weather fetch for default preset
    void fetchWeatherAndAnalyze(PRESETS[0].lat, PRESETS[0].lon, PRESETS[0].name);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap Satellite / OSM tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const nextLayer =
      layerMode === 'satelit'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            { attribution: 'Tiles © Esri', maxZoom: 18 },
          )
        : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap',
            maxZoom: 19,
          });
    nextLayer.addTo(map);
    tileRef.current = nextLayer;
  }, [layerMode]);

  const selectPreset = (preset: FarmPreset) => {
    setCoords({ lat: preset.lat, lon: preset.lon });
    setLocationName(preset.name);
    if (mapRef.current) {
      mapRef.current.flyTo([preset.lat, preset.lon], 13, { duration: 0.7 });
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([preset.lat, preset.lon]);
    }
    void fetchWeatherAndAnalyze(preset.lat, preset.lon, preset.name);
  };

  const handleAnalyzeClick = () => {
    void runPrediction({
      locName: locationName,
      cropVal: crop,
      areaVal: areaM2,
      moistVal: soilMoisture,
      phVal: ph,
      nVal: nitrogen,
      pVal: phosphorus,
      kVal: potassium,
      w: weather,
    });
  };

  const soilClasses: SoilStatus[] = ['Baik', 'Perlu perhatian', 'Kritis'];
  const pestClasses: PestRisk[] = ['Rendah', 'Sedang', 'Tinggi'];
  const allRecs = result
    ? [...result.recommendations.pest, ...result.recommendations.fertilizer, ...result.recommendations.irrigation]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] font-medium text-ink tracking-tight leading-tight">
            Peta GIS & AI
          </h1>
          <p className="text-xs text-muted mt-1">
            Klik titik kebun mana saja di peta untuk menarik curah hujan 7 hari dari Open-Meteo dan menganalisisnya dengan 4 model AI lokal.
          </p>
        </div>
        <Badge tone={weather.source === 'live' ? 'moss' : 'ochre'}>
          {loadingWeather
            ? 'Mengambil data cuaca…'
            : weather.source === 'live'
            ? `Open-Meteo aktif · ${weather.fetchedAt}`
            : 'Estimasi offline'}
        </Badge>
      </div>

      {/* Location presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted mr-1">Lokasi cepat:</span>
        {PRESETS.map((p) => {
          const active = locationName === p.name;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => selectPreset(p)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                active
                  ? 'bg-pine text-linen border-pine'
                  : 'bg-surface text-ink border-line hover:border-pine/50'
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span>{p.name}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="text-xs text-brick bg-brick-soft border border-brick/20 rounded-lg px-3.5 py-2.5">
          {error}
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Real GIS Map + 7-day Rainfall Chart */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink truncate">{locationName}</div>
                <div className="font-mono text-[11px] text-muted tabular-nums">
                  {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)}
                </div>
              </div>
              <div className="inline-flex items-center rounded-lg bg-sand/80 p-0.5 border border-line text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setLayerMode('satelit')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition ${
                    layerMode === 'satelit' ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                  }`}
                >
                  <Layers className="w-3 h-3" /> Satelit
                </button>
                <button
                  type="button"
                  onClick={() => setLayerMode('peta')}
                  className={`px-2.5 py-1 rounded-md font-medium transition ${
                    layerMode === 'peta' ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
                  }`}
                >
                  Peta
                </button>
              </div>
            </div>

            <div
              ref={mapElRef}
              className="w-full h-[340px] rounded-lg border border-line overflow-hidden z-0"
              aria-label="Peta GIS interaktif lokasi kebun"
            />
            <p className="text-[11px] text-muted px-0.5">
              Klik di mana saja pada peta untuk memindahkan pin dan memuat ulang curah hujan wilayah tersebut.
            </p>
          </Card>

          {/* Weather & Rainfall Strip */}
          <Card className="p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <CloudRain className="w-4 h-4 text-moss" />
                <span>Curah Hujan & Cuaca 7 Hari</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchWeatherAndAnalyze(coords.lat, coords.lon, locationName)}
                disabled={loadingWeather}
                className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingWeather ? 'animate-spin' : ''}`} />
                Muat ulang
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg bg-linen border border-line p-2.5">
                <div className="text-muted flex items-center gap-1">
                  <CloudRain className="w-3 h-3" /> Hujan 7 hr
                </div>
                <div className="font-mono text-base font-semibold text-ink mt-0.5 tabular-nums">
                  {fmtNum(weather.rain7d, 1)} mm
                </div>
              </div>
              <div className="rounded-lg bg-linen border border-line p-2.5">
                <div className="text-muted flex items-center gap-1">
                  <Thermometer className="w-3 h-3" /> Suhu udara
                </div>
                <div className="font-mono text-base font-semibold text-ink mt-0.5 tabular-nums">
                  {fmtNum(weather.airTemp, 1)} °C
                </div>
              </div>
              <div className="rounded-lg bg-linen border border-line p-2.5">
                <div className="text-muted flex items-center gap-1">
                  <Wind className="w-3 h-3" /> Lembap udara
                </div>
                <div className="font-mono text-base font-semibold text-ink mt-0.5 tabular-nums">
                  {weather.airHumidity}%
                </div>
              </div>
              <div className="rounded-lg bg-linen border border-line p-2.5">
                <div className="text-muted flex items-center gap-1">
                  <Droplets className="w-3 h-3" /> Tanah satelit
                </div>
                <div className="font-mono text-base font-semibold text-ink mt-0.5 tabular-nums">
                  {weather.soilMoistureEst}%
                </div>
              </div>
            </div>

            <div className="h-[175px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weather.dailyRain} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="#E3DED3" strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#68645D' }} axisLine={{ stroke: '#E3DED3' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#68645D', fontFamily: 'IBM Plex Mono, monospace' }} axisLine={false} tickLine={false} unit=" mm" width={54} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E3DED3',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: number) => [`${fmtNum(val, 1)} mm`, 'Curah hujan']}
                  />
                  <Bar dataKey="mm" fill="#5A8396" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-muted">
              Data cuaca & kelembapan permukaan (0–1 cm) berasal dari satelit/model Open-Meteo gratis. Unsur hara tanah (pH, N-P-K) tetap diisi dari hasil cek kebun di sebelah kanan.
            </p>
          </Card>
        </div>

        {/* RIGHT COLUMN: Controls + Visible 4-Model AI Output */}
        <div className="lg:col-span-6 space-y-4">
          {/* Input parameters */}
          <Card className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-ink">Parameter Tanah & Tanaman</h2>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSoilMoisture(64);
                    setPh(6.5);
                    setNitrogen(85);
                    setPhosphorus(44);
                    setPotassium(165);
                  }}
                  className="text-[11px] px-2 py-1 rounded-md border border-moss/30 bg-moss-soft/60 text-moss font-medium hover:bg-moss-soft transition"
                >
                  Subur
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSoilMoisture(38);
                    setPh(5.0);
                    setNitrogen(20);
                    setPhosphorus(10);
                    setPotassium(60);
                  }}
                  className="text-[11px] px-2 py-1 rounded-md border border-ochre/30 bg-ochre-soft/60 text-ochre font-medium hover:bg-ochre-soft transition"
                >
                  Asam & kurus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSoilMoisture(99);
                    setPh(6.4);
                    setNitrogen(65);
                  }}
                  className="text-[11px] px-2 py-1 rounded-md border border-brick/30 bg-brick-soft/60 text-brick font-medium hover:bg-brick-soft transition"
                >
                  Sensor error 99%
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Tanaman">
                <Select value={crop} onChange={(e) => setCrop(e.target.value as CropType)}>
                  {CROPS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Luas lahan (m²)">
                <Input
                  type="number"
                  min={1}
                  max={50000}
                  value={areaM2}
                  onChange={(e) => setAreaM2(Math.max(1, Number(e.target.value)))}
                />
              </Field>
            </div>

            <div className="space-y-3 pt-1">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Kelembapan tanah</span>
                  <span className="font-mono tabular-nums font-medium text-ink">{soilMoisture}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  value={soilMoisture}
                  onChange={(e) => setSoilMoisture(Number(e.target.value))}
                  className="w-full accent-moss"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">pH tanah (asam/basa)</span>
                  <span className="font-mono tabular-nums font-medium text-ink">{fmtNum(ph, 1)}</span>
                </div>
                <input
                  type="range"
                  min={4.0}
                  max={8.5}
                  step={0.1}
                  value={ph}
                  onChange={(e) => setPh(Number(e.target.value))}
                  className="w-full accent-ochre"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Nitrogen N (kesuburan daun)</span>
                  <span className="font-mono tabular-nums font-medium text-ink">{nitrogen} mg/kg</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={140}
                  step={1}
                  value={nitrogen}
                  onChange={(e) => setNitrogen(Number(e.target.value))}
                  className="w-full accent-pine"
                />
              </label>
            </div>

            <Button
              variant="primary"
              onClick={handleAnalyzeClick}
              disabled={runningAi || loadingWeather}
              className="w-full py-2.5"
            >
              <Sparkles className="w-4 h-4" />
              {runningAi ? 'Menganalisis…' : 'Analisis dengan AI'}
            </Button>
          </Card>

          {/* Transparent AI Output Panel */}
          {result && (
            <Card className="p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-pine text-linen flex items-center justify-center shrink-0">
                    <Cpu className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="font-serif text-lg font-medium text-ink leading-tight">Hasil Analisis AI</div>
                    <div className="font-mono text-[11px] text-muted tabular-nums">
                      4 Model Lokal · {fmtNum(result.latency_ms, 2)} ms · {fmtNum(result.energy_mwh, 4)} mWh · Tanpa GPU
                    </div>
                  </div>
                </div>
                <StatusDot tone={soilTone(result.soil_status)} label={result.soil_status} />
              </div>

              {/* Assistant-style plain summary */}
              <div className="rounded-lg bg-linen border border-line p-3.5 text-sm text-ink leading-relaxed">
                {result.summary_text}
              </div>

              {/* Probability distributions from the 30-tree Random Forests */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-ink">
                    Kesehatan tanah (Random Forest)
                  </div>
                  {soilClasses.map((cls) => (
                    <ProbBar
                      key={cls}
                      label={cls}
                      value={result.soil_probs[cls] ?? 0}
                      colorClass={cls === 'Kritis' ? 'bg-brick' : cls === 'Perlu perhatian' ? 'bg-ochre' : 'bg-moss'}
                    />
                  ))}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">Risiko hama (Random Forest)</span>
                    <StatusDot tone={pestTone(result.pest_risk)} label={result.pest_risk} />
                  </div>
                  {pestClasses.map((cls) => (
                    <ProbBar
                      key={cls}
                      label={cls}
                      value={result.pest_probs[cls] ?? 0}
                      colorClass={cls === 'Tinggi' ? 'bg-brick' : cls === 'Sedang' ? 'bg-ochre' : 'bg-moss'}
                    />
                  ))}
                </div>
              </div>

              {/* Yield & Anomaly Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg border border-line bg-linen/60 p-3">
                  <div className="text-xs text-muted">Perkiraan panen (Regresi)</div>
                  <div className="font-serif text-2xl font-medium text-ink mt-0.5 tabular-nums">
                    {fmtNum(result.predicted_yield_kg, 0)}{' '}
                    <span className="font-mono text-xs text-muted font-normal">kg ({result.crop})</span>
                  </div>
                </div>
                <div
                  className={`rounded-lg border p-3 ${
                    result.is_anomaly ? 'border-brick/30 bg-brick-soft/60' : 'border-moss/25 bg-moss-soft/50'
                  }`}
                >
                  <div className="text-xs text-muted flex items-center gap-1">
                    {result.is_anomaly ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-brick" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-moss" />
                    )}
                    <span>Deteksi anomali (Isolation Forest)</span>
                  </div>
                  <div className="text-xs font-medium text-ink mt-1 leading-snug">
                    {result.is_anomaly ? result.anomaly_note : 'Pembacaan wajar, tidak ada lonjakan sensor.'}
                  </div>
                </div>
              </div>

              {/* Explainability factors */}
              <div className="space-y-2 pt-2 border-t border-line">
                <div className="text-xs font-semibold text-ink">Faktor yang dilihat AI</div>
                <ul className="space-y-1 text-xs text-muted list-disc pl-4">
                  {result.factors.map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </div>

              {/* Organic Recommendations */}
              {allRecs.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-line">
                  <div className="text-xs font-semibold text-ink">Saran perawatan organik</div>
                  <div className="space-y-2">
                    {allRecs.slice(0, 4).map((r, idx) => (
                      <div key={idx} className="rounded-lg border border-line bg-linen/50 px-3 py-2 text-xs">
                        <div className="font-semibold text-ink">{r.title}</div>
                        <p className="text-muted mt-0.5 leading-relaxed">{r.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
