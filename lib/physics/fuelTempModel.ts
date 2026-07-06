/**
 * NPM-77 Yakıt Merkez Sıcaklığı Hesaplama Motoru
 *
 * Yöntem: Katmanlı Silindirik Termal Direnç Modeli
 * Denklem kaynağı: Incropera & DeWitt, "Fundamentals of Heat and Mass Transfer"
 *                  IAEA-TECDOC-1540, NRC NUREG/CR-6994
 *
 * Termal devre:
 *   T_center → [R_fuel] → T_fuel_surf → [R_gap] → T_clad_in → [R_clad] → T_clad_out → [R_film] → T_coolant
 */

import { NPM77_GEOMETRY, type PowerMode } from "./npm77Geometry";
import {
  uo2ThermalConductivity,
  uo2AvgThermalConductivity,
  m5ThermalConductivity,
  heThermalConductivity,
} from "./thermalConductivity";

// ─── Tip Tanımları ───────────────────────────────────────────────────────────

export interface FuelTempInput {
  /** Lineer ısı üretim hızı [W/m] */
  linearHeatRate: number;
  /** Soğutucu sıcaklığı [°C] */
  coolantTemp: number;
  /** Film ısı transfer katsayısı [W/m²·K] */
  filmCoefficient?: number;
  /** Hesap modu */
  powerMode?: PowerMode;
}

export interface RadialPoint {
  /** Merkeze olan mesafe [mm] */
  r_mm: number;
  /** O noktadaki sıcaklık [°C] */
  tempC: number;
  /** Hangi bölge */
  region: "fuel" | "gap" | "clad" | "coolant";
}

export interface FuelTempResult {
  /** Yakıt merkez sıcaklığı [°C] */
  T_center: number;
  /** Yakıt yüzey sıcaklığı [°C] */
  T_fuel_surface: number;
  /** Clad iç yüzey sıcaklığı [°C] */
  T_clad_inner: number;
  /** Clad dış yüzey sıcaklığı [°C] */
  T_clad_outer: number;
  /** Soğutucu sıcaklığı [°C] */
  T_coolant: number;
  /** Termal direnç değerleri [m·K/W] */
  thermalResistances: {
    R_fuel: number;
    R_gap: number;
    R_clad: number;
    R_film: number;
    R_total: number;
  };
  /** Radyal sıcaklık profili (grafik için) */
  radialProfile: RadialPoint[];
  /** Güvenlik marjı: UO2 erime noktasına mesafe [°C] */
  safetyMarginToMelting: number;
  /** UO2 erime sıcaklığı [°C] */
  meltingPoint: number;
  /** Hesapta kullanılan ortalama k_UO2 [W/m·K] */
  k_fuel_avg: number;
  /** Hesapta kullanılan k_gap [W/m·K] */
  k_gap: number;
  /** Hesapta kullanılan k_clad [W/m·K] */
  k_clad: number;
}

// ─── Sabitler ────────────────────────────────────────────────────────────────

/** UO₂ erime sıcaklığı [°C] — Fresh fuel, MATPRO korelasyonu */
const UO2_MELTING_POINT_C = 2840;

/** Varsayılan PWR film katsayısı [W/m²·K] — NPM-77 koşulları */
const DEFAULT_FILM_COEFFICIENT = 28000;

// ─── Yardımcı Fonksiyonlar ───────────────────────────────────────────────────

/**
 * Silindirik clad/gap termal direnci
 * R = ln(r_out / r_in) / (2π · k)   [m·K/W]
 */
function cylindricalResistance(
  r_inner: number,
  r_outer: number,
  k: number
): number {
  return Math.log(r_outer / r_inner) / (2 * Math.PI * k);
}

/**
 * Film (konveksiyon) termal direnci
 * R = 1 / (2π · r_outer · h)   [m·K/W]
 */
function filmResistance(r_outer: number, h: number): number {
  return 1.0 / (2 * Math.PI * r_outer * h);
}

// ─── Ana Hesaplama Motoru ────────────────────────────────────────────────────

/**
 * NPM-77 yakıt merkez sıcaklığı hesabı
 * İteratif yöntem: k_avg sıcaklığa bağlı olduğu için 10 iterasyon yeterli.
 */
export function calculateFuelCenterTemp(input: FuelTempInput): FuelTempResult {
  const {
    linearHeatRate: q_prime,
    coolantTemp: T_coolant,
    filmCoefficient: h = DEFAULT_FILM_COEFFICIENT,
  } = input;

  const geo = NPM77_GEOMETRY;

  const r_f = geo.fuelPelletRadius;         // yakıt yarıçapı
  const r_gi = r_f;                          // gap iç yarıçapı = pellet dış
  const r_go = geo.cladInnerRadius;          // gap dış yarıçapı = clad iç
  const r_ci = geo.cladInnerRadius;          // clad iç yarıçapı
  const r_co = geo.cladOuterRadius;          // clad dış yarıçapı

  // Gap sıcaklığı tahmini (gap ortası için)
  const T_gap_est = T_coolant + 200;

  // Gap ve clad ısıl iletkenlikleri (gap ortasından hesapla)
  const k_gap = heThermalConductivity(T_gap_est);
  const k_clad = m5ThermalConductivity(T_gap_est);

  // Sabit direnç bileşenleri
  const R_gap = cylindricalResistance(r_gi, r_go, k_gap);
  const R_clad = cylindricalResistance(r_ci, r_co, k_clad);
  const R_film = filmResistance(r_co, h);

  // T_clad_outer ve T_clad_inner
  const T_clad_outer = T_coolant + q_prime * R_film;
  const T_clad_inner = T_clad_outer + q_prime * R_clad;
  const T_fuel_surface = T_clad_inner + q_prime * R_gap;

  // İteratif UO₂ merkez sıcaklığı hesabı (k_avg sıcaklığa bağlı)
  let T_center = T_fuel_surface + 300; // ilk tahmin

  for (let iter = 0; iter < 15; iter++) {
    const k_avg = uo2AvgThermalConductivity(T_fuel_surface, T_center);
    const R_fuel = 1.0 / (4 * Math.PI * k_avg);
    const T_center_new = T_fuel_surface + q_prime * R_fuel;

    if (Math.abs(T_center_new - T_center) < 0.1) {
      T_center = T_center_new;
      break;
    }
    T_center = T_center_new;
  }

  // Son k_avg hesapla
  const k_fuel_avg = uo2AvgThermalConductivity(T_fuel_surface, T_center);
  const R_fuel = 1.0 / (4 * Math.PI * k_fuel_avg);
  const R_total = R_fuel + R_gap + R_clad + R_film;

  // Radyal profil oluştur
  const radialProfile = buildRadialProfile(
    T_center,
    T_fuel_surface,
    T_clad_inner,
    T_clad_outer,
    T_coolant,
    q_prime,
    k_fuel_avg
  );

  return {
    T_center: parseFloat(T_center.toFixed(1)),
    T_fuel_surface: parseFloat(T_fuel_surface.toFixed(1)),
    T_clad_inner: parseFloat(T_clad_inner.toFixed(1)),
    T_clad_outer: parseFloat(T_clad_outer.toFixed(1)),
    T_coolant: parseFloat(T_coolant.toFixed(1)),
    thermalResistances: {
      R_fuel: parseFloat(R_fuel.toFixed(6)),
      R_gap: parseFloat(R_gap.toFixed(6)),
      R_clad: parseFloat(R_clad.toFixed(6)),
      R_film: parseFloat(R_film.toFixed(6)),
      R_total: parseFloat(R_total.toFixed(6)),
    },
    radialProfile,
    safetyMarginToMelting: parseFloat(
      (UO2_MELTING_POINT_C - T_center).toFixed(1)
    ),
    meltingPoint: UO2_MELTING_POINT_C,
    k_fuel_avg: parseFloat(k_fuel_avg.toFixed(3)),
    k_gap: parseFloat(k_gap.toFixed(4)),
    k_clad: parseFloat(k_clad.toFixed(3)),
  };
}

// ─── Radyal Profil Oluşturucu ────────────────────────────────────────────────

function buildRadialProfile(
  T_center: number,
  T_fuel_surface: number,
  T_clad_inner: number,
  T_clad_outer: number,
  T_coolant: number,
  q_prime: number,
  k_fuel_avg: number
): RadialPoint[] {
  const geo = NPM77_GEOMETRY;
  const points: RadialPoint[] = [];
  const N_FUEL = 40;
  const N_GAP = 5;
  const N_CLAD = 15;

  // Yakıt bölgesi: T(r) = T_center - (q''' · r²) / (4k)
  // q''' = q' / (π r_f²)
  const q_vol =
    q_prime / (Math.PI * Math.pow(geo.fuelPelletRadius, 2));

  for (let i = 0; i <= N_FUEL; i++) {
    const r = (i / N_FUEL) * geo.fuelPelletRadius;
    const T = T_center - (q_vol * Math.pow(r, 2)) / (4 * k_fuel_avg);
    points.push({
      r_mm: parseFloat((r * 1000).toFixed(3)),
      tempC: parseFloat(T.toFixed(1)),
      region: "fuel",
    });
  }

  // Gap bölgesi: lineer interpolasyon
  for (let i = 1; i <= N_GAP; i++) {
    const t = i / N_GAP;
    const r =
      geo.fuelPelletRadius +
      t * (geo.cladInnerRadius - geo.fuelPelletRadius);
    const T = T_fuel_surface + t * (T_clad_inner - T_fuel_surface);
    points.push({
      r_mm: parseFloat((r * 1000).toFixed(3)),
      tempC: parseFloat(T.toFixed(1)),
      region: "gap",
    });
  }

  // Clad bölgesi: logaritmik profil
  for (let i = 1; i <= N_CLAD; i++) {
    const t = i / N_CLAD;
    const r =
      geo.cladInnerRadius +
      t * (geo.cladOuterRadius - geo.cladInnerRadius);
    // T(r) = T_clad_inner - ΔT_clad * ln(r/r_ci) / ln(r_co/r_ci)
    const lnRatio =
      Math.log(r / geo.cladInnerRadius) /
      Math.log(geo.cladOuterRadius / geo.cladInnerRadius);
    const T = T_clad_inner - (T_clad_inner - T_clad_outer) * lnRatio;
    points.push({
      r_mm: parseFloat((r * 1000).toFixed(3)),
      tempC: parseFloat(T.toFixed(1)),
      region: "clad",
    });
  }

  // Soğutucu noktası
  points.push({
    r_mm: parseFloat((geo.cladOuterRadius * 1000 + 0.5).toFixed(3)),
    tempC: T_coolant,
    region: "coolant",
  });

  return points;
}

// ─── NPM-77 Hazır Hesap Fonksiyonları ────────────────────────────────────────

/** Nominal koşullarda NPM-77 analizi */
export function calculateNominalCase(): FuelTempResult {
  return calculateFuelCenterTemp({
    linearHeatRate: NPM77_GEOMETRY.nominalLinearHeatRate,
    coolantTemp: NPM77_GEOMETRY.coolantInletTemp,
    powerMode: "nominal",
  });
}

/** Maksimum güç koşulunda NPM-77 analizi */
export function calculateMaxCase(): FuelTempResult {
  return calculateFuelCenterTemp({
    linearHeatRate: NPM77_GEOMETRY.maxLinearHeatRate,
    coolantTemp: NPM77_GEOMETRY.coolantInletTemp,
    powerMode: "maximum",
  });
}
