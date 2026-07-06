"use client";

import { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { calculateFuelCenterTemp, calculateNominalCase, calculateMaxCase } from "@/lib/physics/fuelTempModel";
import { NPM77_GEOMETRY } from "@/lib/physics/npm77Geometry";
import type { FuelTempResult } from "@/lib/physics/fuelTempModel";
import { cn } from "@/lib/utils";

// ─── Renk Sabitleri ──────────────────────────────────────────────────────────
const REGION_COLORS = {
  fuel: "#f59e0b",
  gap: "#06b6d4",
  clad: "#8b5cf6",
  coolant: "#3b82f6",
};

// ─── Alt Bileşenler ──────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  unit,
  color = "primary",
  sublabel,
}: {
  label: string;
  value: string | number;
  unit: string;
  color?: "primary" | "warning" | "danger" | "success" | "muted";
  sublabel?: string;
}) {
  const colorClass = {
    primary: "text-cyan-400 border-cyan-400/30 bg-cyan-400/5",
    warning: "text-amber-400 border-amber-400/30 bg-amber-400/5",
    danger: "text-red-400 border-red-400/30 bg-red-400/5",
    success: "text-emerald-400 border-emerald-400/30 bg-emerald-400/5",
    muted: "text-slate-300 border-slate-600/50 bg-slate-800/40",
  }[color];

  return (
    <div className={cn("rounded-lg border p-4", colorClass)}>
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-1">
        {label}
      </p>
      <p className="text-2xl font-bold tabular-nums">
        {typeof value === "number" ? value.toFixed(1) : value}
        <span className="text-sm font-normal text-slate-400 ml-1">{unit}</span>
      </p>
      {sublabel && (
        <p className="text-xs text-slate-500 mt-1">{sublabel}</p>
      )}
    </div>
  );
}

function SafetyBar({ margin, meltingPoint }: { margin: number; meltingPoint: number }) {
  const percent = Math.max(0, Math.min(100, (margin / meltingPoint) * 100));
  const color =
    percent > 50 ? "bg-emerald-500" : percent > 25 ? "bg-amber-500" : "bg-red-500";

  return (
    <div>
      <div className="flex justify-between text-xs text-slate-400 mb-1">
        <span>Erime Noktasına Güvenlik Marjı</span>
        <span className="font-medium text-slate-200">{margin.toFixed(0)} °C</span>
      </div>
      <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700">
        <div
          className={cn("h-full rounded-full transition-all duration-500", color)}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-slate-600 mt-1">
        <span>0</span>
        <span>UO₂ Erime: {meltingPoint} °C</span>
      </div>
    </div>
  );
}

function ResistanceTable({ resistances }: { resistances: FuelTempResult["thermalResistances"] }) {
  const rows = [
    { label: "Yakıt (UO₂)", key: "R_fuel", color: REGION_COLORS.fuel },
    { label: "Gap (He)", key: "R_gap", color: REGION_COLORS.gap },
    { label: "Clad (M5)", key: "R_clad", color: REGION_COLORS.clad },
    { label: "Film (konveksiyon)", key: "R_film", color: REGION_COLORS.coolant },
  ] as const;

  return (
    <div className="space-y-2">
      {rows.map(({ label, key, color }) => {
        const val = resistances[key];
        const pct = (val / resistances.R_total) * 100;
        return (
          <div key={key}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">{label}</span>
              <span className="font-mono text-slate-300">
                {val.toFixed(5)} m·K/W ({pct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800">
              <div
                className="h-full rounded-full"
                style={{ width: `${pct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Özel Tooltip ────────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; payload: { region: string } }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const regionLabels: Record<string, string> = {
    fuel: "Yakıt (UO₂)",
    gap: "Gap (He)",
    clad: "Clad (M5)",
    coolant: "Soğutucu",
  };
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 shadow-xl text-sm">
      <p className="text-slate-400 text-xs mb-1">r = {label} mm</p>
      <p className="font-bold text-white">
        T = {payload[0].value.toFixed(1)} °C
      </p>
      <p className="text-xs text-slate-500">
        {regionLabels[payload[0].payload.region] ?? ""}
      </p>
    </div>
  );
}

// ─── Ana Bileşen ─────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [mode, setMode] = useState<"nominal" | "maximum">("maximum");
  const [customQ, setCustomQ] = useState<string>("");
  const [customT, setCustomT] = useState<string>("");
  const [result, setResult] = useState<FuelTempResult | null>(null);

  // İlk yükleme
  useEffect(() => {
    setResult(mode === "nominal" ? calculateNominalCase() : calculateMaxCase());
  }, [mode]);

  function handleCustomCalc() {
    const q = parseFloat(customQ);
    const t = parseFloat(customT);
    if (isNaN(q) || isNaN(t)) return;
    setResult(
      calculateFuelCenterTemp({ linearHeatRate: q * 1000, coolantTemp: t })
    );
  }

  const geo = NPM77_GEOMETRY;
  const isOverlimit = result ? result.T_center > result.meltingPoint * 0.85 : false;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 lg:p-6">
      {/* ── Başlık ── */}
      <header className="mb-6 border-b border-slate-800 pb-4">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-xs font-medium text-emerald-400">
                ● ONLINE
              </span>
              <span className="text-xs text-slate-500">Steady-State Analiz</span>
            </div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-white">
              NPM-77 Yakıt Merkez Sıcaklığı Analizi
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              NuScale Power Module · Radyal Termal Analiz · IAEA-TECDOC-1534
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p>Yakıt: UO₂ (max %{geo.maxEnrichment} U-235)</p>
            <p>Clad: {geo.cladMaterial}</p>
            <p>Basınç: {geo.systemPressure} MPa</p>
          </div>
        </div>
      </header>

      {/* ── Mod Seçici ── */}
      <div className="flex gap-2 mb-6">
        {(["nominal", "maximum"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={cn(
              "rounded-md px-4 py-2 text-sm font-medium transition-colors border",
              mode === m
                ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300"
                : "bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200"
            )}
          >
            {m === "nominal"
              ? `Nominal — ${(geo.nominalLinearHeatRate / 1000).toFixed(2)} kW/m`
              : `Maksimum — ${(geo.maxLinearHeatRate / 1000).toFixed(2)} kW/m`}
          </button>
        ))}
      </div>

      {result && (
        <>
          {/* ── Uyarı Bandı ── */}
          {isOverlimit && (
            <div className="mb-4 rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              ⚠ Yakıt merkez sıcaklığı erime sıcaklığının %85'ini aşıyor! Güvenlik sınırı kontrolü gerekli.
            </div>
          )}

          {/* ── Ana Kart Grid ── */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
            <StatCard
              label="Yakıt Merkezi"
              value={result.T_center}
              unit="°C"
              color={result.T_center > 1800 ? "danger" : result.T_center > 1200 ? "warning" : "primary"}
              sublabel="T_center"
            />
            <StatCard
              label="Yakıt Yüzeyi"
              value={result.T_fuel_surface}
              unit="°C"
              color="warning"
              sublabel="T_fuel_surface"
            />
            <StatCard
              label="Clad İç Yüzey"
              value={result.T_clad_inner}
              unit="°C"
              color="muted"
              sublabel="T_clad_inner"
            />
            <StatCard
              label="Clad Dış Yüzey"
              value={result.T_clad_outer}
              unit="°C"
              color="muted"
              sublabel="T_clad_outer"
            />
            <StatCard
              label="Soğutucu"
              value={result.T_coolant}
              unit="°C"
              color="success"
              sublabel="T_coolant"
            />
          </div>

          {/* ── Orta Grid ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">

            {/* Radyal Profil Grafiği */}
            <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <h2 className="text-sm font-semibold text-slate-200 mb-4">
                Radyal Sıcaklık Profili — T(r)
              </h2>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart
                  data={result.radialProfile}
                  margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="r_mm"
                    label={{ value: "r (mm)", position: "insideBottom", offset: -2, fill: "#64748b", fontSize: 11 }}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <YAxis
                    label={{ value: "T (°C)", angle: -90, position: "insideLeft", fill: "#64748b", fontSize: 11 }}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine
                    y={result.meltingPoint}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    label={{ value: "Erime Noktası", fill: "#ef4444", fontSize: 10 }}
                  />
                  <ReferenceLine
                    x={geo.fuelPelletRadius * 1000}
                    stroke="#f59e0b"
                    strokeDasharray="3 3"
                    strokeOpacity={0.5}
                  />
                  <ReferenceLine
                    x={geo.cladInnerRadius * 1000}
                    stroke="#06b6d4"
                    strokeDasharray="3 3"
                    strokeOpacity={0.5}
                  />
                  <ReferenceLine
                    x={geo.cladOuterRadius * 1000}
                    stroke="#8b5cf6"
                    strokeDasharray="3 3"
                    strokeOpacity={0.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="tempC"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4, fill: "#f59e0b" }}
                    name="T(r)"
                  />
                </LineChart>
              </ResponsiveContainer>
              {/* Bölge göstergesi */}
              <div className="flex gap-4 mt-3 text-xs text-slate-500 justify-center">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-400 inline-block rounded" />
                  Yakıt (0 – {(geo.fuelPelletRadius * 1000).toFixed(2)} mm)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-cyan-400 inline-block rounded" />
                  Gap ({(geo.fuelPelletRadius * 1000).toFixed(2)} – {(geo.cladInnerRadius * 1000).toFixed(2)} mm)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-violet-400 inline-block rounded" />
                  Clad ({(geo.cladInnerRadius * 1000).toFixed(2)} – {(geo.cladOuterRadius * 1000).toFixed(2)} mm)
                </span>
              </div>
            </div>

            {/* Sağ Panel */}
            <div className="space-y-4">
              {/* Güvenlik Marjı */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <h2 className="text-sm font-semibold text-slate-200 mb-3">Güvenlik Analizi</h2>
                <SafetyBar
                  margin={result.safetyMarginToMelting}
                  meltingPoint={result.meltingPoint}
                />
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-md bg-slate-800/60 p-2">
                    <p className="text-slate-500">k_fuel avg</p>
                    <p className="font-mono text-slate-200 font-medium">{result.k_fuel_avg} W/m·K</p>
                  </div>
                  <div className="rounded-md bg-slate-800/60 p-2">
                    <p className="text-slate-500">k_gap (He)</p>
                    <p className="font-mono text-slate-200 font-medium">{result.k_gap} W/m·K</p>
                  </div>
                  <div className="rounded-md bg-slate-800/60 p-2">
                    <p className="text-slate-500">k_clad (M5)</p>
                    <p className="font-mono text-slate-200 font-medium">{result.k_clad} W/m·K</p>
                  </div>
                  <div className="rounded-md bg-slate-800/60 p-2">
                    <p className="text-slate-500">ΔT toplam</p>
                    <p className="font-mono text-slate-200 font-medium">
                      {(result.T_center - result.T_coolant).toFixed(1)} °C
                    </p>
                  </div>
                </div>
              </div>

              {/* Termal Direnç */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <h2 className="text-sm font-semibold text-slate-200 mb-3">Termal Direnç Dağılımı</h2>
                <ResistanceTable resistances={result.thermalResistances} />
              </div>
            </div>
          </div>

          {/* ── Özel Hesap Paneli ── */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 mb-4">
            <h2 className="text-sm font-semibold text-slate-200 mb-3">Özel Parametre Hesabı</h2>
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Lineer Güç (kW/m)
                </label>
                <input
                  type="number"
                  value={customQ}
                  onChange={(e) => setCustomQ(e.target.value)}
                  placeholder={`${(geo.maxLinearHeatRate / 1000).toFixed(2)}`}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 w-36 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Soğutucu T (°C)
                </label>
                <input
                  type="number"
                  value={customT}
                  onChange={(e) => setCustomT(e.target.value)}
                  placeholder="195"
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 w-36 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <button
                onClick={handleCustomCalc}
                className="rounded-md bg-cyan-500/20 border border-cyan-500/50 px-4 py-2 text-sm font-medium text-cyan-300 hover:bg-cyan-500/30 transition-colors"
              >
                Hesapla
              </button>
            </div>
          </div>

          {/* ── Geometri Tablosu ── */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold text-slate-200 mb-3">
              NPM-77 Yakıt Pin Geometrisi — FSAR Parametreleri
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="pb-2 text-slate-500 font-medium">Parametre</th>
                    <th className="pb-2 text-slate-500 font-medium">Değer</th>
                    <th className="pb-2 text-slate-500 font-medium">Birim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {[
                    ["Yakıt Pellet Çapı", (geo.fuelPelletDiameter * 1000).toFixed(3), "mm"],
                    ["Clad İç Çapı", (geo.cladInnerDiameter * 1000).toFixed(3), "mm"],
                    ["Clad Dış Çapı", (geo.cladOuterDiameter * 1000).toFixed(3), "mm"],
                    ["Gap Kalınlığı", (geo.gapThickness * 1000).toFixed(4), "mm"],
                    ["Clad Kalınlığı", (geo.cladThickness * 1000).toFixed(3), "mm"],
                    ["Aktif Yakıt Yüksekliği", (geo.activeFuelLength * 1000).toFixed(0), "mm"],
                    ["Nominal Lineer Güç", (geo.nominalLinearHeatRate / 1000).toFixed(2), "kW/m"],
                    ["Maksimum Lineer Güç", (geo.maxLinearHeatRate / 1000).toFixed(2), "kW/m"],
                    ["Soğutucu Giriş T", geo.coolantInletTemp.toString(), "°C"],
                    ["Sistem Basıncı", geo.systemPressure.toString(), "MPa"],
                    ["Yakıt Malzemesi", geo.fuelMaterial, "—"],
                    ["Clad Malzemesi", geo.cladMaterial, "—"],
                  ].map(([param, val, unit]) => (
                    <tr key={param} className="hover:bg-slate-800/30">
                      <td className="py-1.5 text-slate-400">{param}</td>
                      <td className="py-1.5 font-mono text-slate-200">{val}</td>
                      <td className="py-1.5 text-slate-500">{unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── Footer ── */}
      <footer className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-600 text-center">
        NPM-77 HMI · Yakıt Termal Analiz Modülü · IAEA-TECDOC-1534 Korelasyonu ·
        Steady-State Silindirik Isı İletimi
      </footer>
    </div>
  );
}
