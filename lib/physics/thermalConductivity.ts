/**
 * Yakıt ve Clad Malzemeleri için Isıl İletkenlik Korelasyonları
 *
 * UO2: IAEA-TECDOC-1534 (2007) korelasyonu — nükleer mühendislikte
 *      lisanslama analizleri için kabul görmüş standart model.
 *
 * M5 Clad: FRAMATOME / NRC onaylı M5 veri tabanı
 *
 * He Gap: NIST termodinamik veri tabanı
 */

// ─── UO₂ Isıl İletkenliği ────────────────────────────────────────────────────

/**
 * UO₂ yakıt ısıl iletkenliği — IAEA-TECDOC-1534 Korelasyonu
 *
 * k(T) = 1 / (A + B·T) + C·T³   [W/m·K]
 *
 * Geçerli aralık: 300 K — 2800 K (27°C — 2527°C)
 * Sabitler: Stoichiometric UO₂ için (burnup = 0 varsayımı)
 *
 * @param tempC  Sıcaklık [°C]
 * @returns      Isıl iletkenlik [W/m·K]
 */
export function uo2ThermalConductivity(tempC: number): number {
  const T = tempC + 273.15; // K cinsine çevir

  // IAEA-TECDOC-1534 sabitleri
  const A = 0.0452;  // m·K/W
  const B = 2.46e-4; // m/W
  const C = 5.47e-9; // W/m·K⁴  (phonon radiative term)

  const k = 1.0 / (A + B * T) + C * Math.pow(T, 3);

  // Fiziksel sınırlar: 1.5 — 10 W/m·K arası geçerli
  return Math.max(1.5, Math.min(10.0, k));
}

/**
 * UO₂ için ortalama ısıl iletkenlik (integral ortalama)
 * T_surface ile T_center arasındaki integral ortalaması.
 * Yakıt merkez sıcaklığı hesabında kullanılır.
 *
 * k_avg = (1 / ΔT) ∫[T_s→T_c] k(T) dT
 *
 * @param tempSurfaceC  Yakıt yüzey sıcaklığı [°C]
 * @param tempCenterC   Yakıt merkez sıcaklığı [°C] (ilk tahmin)
 * @returns             Ortalama ısıl iletkenlik [W/m·K]
 */
export function uo2AvgThermalConductivity(
  tempSurfaceC: number,
  tempCenterC: number
): number {
  const steps = 100;
  const dT = (tempCenterC - tempSurfaceC) / steps;

  if (Math.abs(dT) < 1e-6) return uo2ThermalConductivity(tempSurfaceC);

  let integral = 0;
  for (let i = 0; i < steps; i++) {
    const T = tempSurfaceC + (i + 0.5) * dT;
    integral += uo2ThermalConductivity(T);
  }

  return integral / steps;
}

// ─── M5 Clad Isıl İletkenliği ────────────────────────────────────────────────

/**
 * M5 (Zr-1%Nb) clad ısıl iletkenliği
 * Kaynak: FRAMATOME M5 Properties — NRC SER onaylı
 *
 * k(T) = 12.767 - 5.4348e-4·T + 8.9818e-6·T²   [W/m·K]
 * T: Kelvin cinsinden, 300–1100 K arası geçerli
 *
 * @param tempC  Sıcaklık [°C]
 * @returns      Isıl iletkenlik [W/m·K]
 */
export function m5ThermalConductivity(tempC: number): number {
  const T = tempC + 273.15;
  const k = 12.767 - 5.4348e-4 * T + 8.9818e-6 * Math.pow(T, 2);
  return Math.max(13.0, Math.min(22.0, k));
}

// ─── Helyum Gap Isıl İletkenliği ─────────────────────────────────────────────

/**
 * Helyum gap gazı ısıl iletkenliği
 * Kaynak: NIST WebBook — He termal özellikleri
 *
 * k(T) = 2.682e-3 · T^0.7076   [W/m·K]
 * T: Kelvin, 200–2000 K arası geçerli
 *
 * @param tempC  Sıcaklık [°C]
 * @returns      Isıl iletkenlik [W/m·K]
 */
export function heThermalConductivity(tempC: number): number {
  const T = tempC + 273.15;
  return 2.682e-3 * Math.pow(T, 0.7076);
}

// ─── Veri Tablosu (Grafik için) ───────────────────────────────────────────────

/** k(T) değerlerini 100°C — 2500°C aralığında tablo olarak döndürür */
export function getConductivityTable(): Array<{
  tempC: number;
  uo2: number;
  m5: number;
  he: number;
}> {
  const table = [];
  for (let T = 100; T <= 2500; T += 100) {
    table.push({
      tempC: T,
      uo2: parseFloat(uo2ThermalConductivity(T).toFixed(3)),
      m5: parseFloat(m5ThermalConductivity(T).toFixed(3)),
      he: parseFloat(heThermalConductivity(T).toFixed(4)),
    });
  }
  return table;
}
