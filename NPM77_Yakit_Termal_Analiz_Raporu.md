# NPM-77 Yakıt Merkez Sıcaklığı Termal Analiz Raporu

**Proje:** Teknofest — Nükleer Enstrümantasyon ve Kontrol Sistemleri  
**Kategori:** SCADA Yazılımı ve İnsan Makine Arayüzü (HMI)  
**Analiz Tarihi:** 6 Temmuz 2026  
**Yöntem:** Katmanlı Silindirik Termal Direnç Modeli (Analytical)  
**Referans Standart:** IAEA-TECDOC-1534 (2007)

---

## 1. Giriş

Bu rapor, NuScale Power Module 77 (NPM-77) reaktörüne ait yakıt pin geometrisi için steady-state (kararlı hal) termal analizini içermektedir. Analiz, katmanlı silindirik termal direnç yöntemi kullanılarak gerçekleştirilmiş ve yakıt merkez sıcaklığı (T_center), yüzey sıcaklıkları ile güvenlik marjları hesaplanmıştır.

Elde edilen sonuçlar SCADA/HMI yazılımına entegre edilerek gerçek zamanlı izleme ve analiz imkânı sağlanmıştır.

---

## 2. Metodoloji

### 2.1 Termal Direnç Modeli

Yakıt pininin radyal yönde silindirik simetriye sahip olduğu varsayılarak aşağıdaki termal devre modeli uygulanmıştır:

```
T_center → [R_fuel] → T_fuel_surf → [R_gap] → T_clad_in → [R_clad] → T_clad_out → [R_film] → T_coolant
```

**Genel denklem:**

```
T_center = T_coolant + q' × (R_fuel + R_gap + R_clad + R_film)
```

**Direnç bileşenleri:**

| Bileşen | Formül |
|---------|--------|
| Yakıt direnci | R_fuel = 1 / (4π × k̄_fuel) |
| Gap direnci | R_gap = ln(r_go/r_gi) / (2π × k_gap) |
| Clad direnci | R_clad = ln(r_co/r_ci) / (2π × k_clad) |
| Film direnci | R_film = 1 / (2π × r_co × h) |

### 2.2 Isıl İletkenlik Korelasyonları

**UO₂ Yakıt — IAEA-TECDOC-1534 Korelasyonu:**

```
k(T) = 1 / (A + B·T) + C·T³   [W/m·K]

A = 0.0452 m·K/W
B = 2.46×10⁻⁴ m/W  
C = 5.47×10⁻⁹ W/m·K⁴

Geçerli aralık: 300 K – 2800 K
```

k(T) tablosunun iteratif integrali alınarak ortalama ısıl iletkenlik (k̄) hesaplanmıştır.

**M5 Clad (Zr-1%Nb) — FRAMATOME/NRC Korelasyonu:**

```
k(T) = 12.767 - 5.4348×10⁻⁴·T + 8.9818×10⁻⁶·T²   [W/m·K]
T: Kelvin
```

**Helyum Gap Gazı — NIST Veri Tabanı:**

```
k(T) = 2.682×10⁻³ · T^0.7076   [W/m·K]
```

### 2.3 İterasyon Yöntemi

UO₂'nin ısıl iletkenliği sıcaklığa bağlı olduğundan, merkez sıcaklığı hesabı iteratif olarak gerçekleştirilmiştir:

1. T_center için başlangıç tahmini yap
2. k̄(T_surface, T_center) hesapla
3. Yeni T_center hesapla
4. |ΔT| < 0.1°C olana kadar tekrarla (tipik: 8–10 iterasyon)

---

## 3. Giriş Parametreleri (FSAR Kaynaklı)

### 3.1 Geometri

| Parametre | Değer | Birim | Kaynak |
|-----------|-------|-------|--------|
| Yakıt pellet dış çapı | 8.115 | mm | FSAR Table |
| Clad iç çapı | 8.280 | mm | FSAR Table |
| Clad dış çapı | 9.500 | mm | FSAR Table |
| Gap kalınlığı | 0.0825 | mm | Hesaplanan |
| Clad kalınlığı | 0.610 | mm | Hesaplanan |
| Aktif yakıt yüksekliği | 2000 | mm | FSAR Table |

### 3.2 Güç ve Soğutucu Parametreleri

| Parametre | Nominal | Maksimum | Birim |
|-----------|---------|----------|-------|
| Lineer ısı üretim hızı (q') | 8.20 | 15.26 | kW/m |
| Soğutucu giriş sıcaklığı | 195.0 | 195.0 | °C |
| Sistem basıncı | 12.76 | 12.76 | MPa |
| Film ısı transfer katsayısı (h) | 28,000 | 28,000 | W/m²·K |

### 3.3 Malzeme Özellikleri

| Malzeme | Kullanım Yeri | k (tipik) |
|---------|--------------|-----------|
| UO₂ (sintered, max %4.95 U-235) | Yakıt pellet | ~6.4 W/m·K (300°C'de) |
| M5 (Zr-1%Nb, FRAMATOME) | Clad | ~16.4 W/m·K |
| Helyum | Gap gazı | ~0.267 W/m·K |

---

## 4. Analiz Sonuçları

### 4.1 Sıcaklık Dağılımı

| Konum | Nominal (°C) | Maksimum (°C) |
|-------|-------------|--------------|
| **Yakıt Merkezi (T_center)** | **416.2** | **593.7** |
| Yakıt Yüzeyi (T_fuel_surface) | 313.9 | 416.3 |
| Clad İç Yüzey (T_clad_inner) | 215.7 | 233.6 |
| Clad Dış Yüzey (T_clad_outer) | 204.8 | 213.3 |
| Soğutucu (T_coolant) | 195.0 | 195.0 |

### 4.2 Termal Direnç Dağılımı (Nominal Durum)

| Bileşen | R (m·K/W) | Oran (%) | Açıklama |
|---------|-----------|----------|----------|
| R_fuel (UO₂) | 0.012467 | 46.2 | Baskın direnç |
| R_gap (He) | 0.011976 | 44.4 | Kritik bölge |
| R_clad (M5) | 0.001333 | 4.9 | Küçük direnç |
| R_film (konv.) | 0.001197 | 4.4 | Küçük direnç |
| **R_total** | **0.026972** | **100** | |

### 4.3 Termal Direnç Dağılımı (Maksimum Durum)

| Bileşen | R (m·K/W) | Oran (%) |
|---------|-----------|----------|
| R_fuel (UO₂) | 0.011619 | 44.5 |
| R_gap (He) | 0.011976 | 45.8 |
| R_clad (M5) | 0.001333 | 5.1 |
| R_film (konv.) | 0.001197 | 4.6 |
| **R_total** | **0.026124** | **100** |

### 4.4 Güvenlik Marjları

| Parametre | Nominal | Maksimum | Birim |
|-----------|---------|----------|-------|
| UO₂ erime sıcaklığı | 2840 | 2840 | °C |
| T_center | 416.2 | 593.7 | °C |
| **Erime noktasına marj** | **2423.8** | **2246.3** | **°C** |
| Marj / Erime (%) | 85.3% | 79.1% | — |

> Her iki çalışma koşulunda da yakıt merkez sıcaklığı, UO₂ erime sıcaklığının %15'inden fazla güvenlik marjı ile altında kalmaktadır.

### 4.5 Ortalama Isıl İletkenlik Değerleri

| Malzeme | Nominal | Maksimum | Birim |
|---------|---------|----------|-------|
| k̄_fuel (UO₂) | 6.383 | 6.849 | W/m·K |
| k_gap (He) | 0.2675 | 0.2675 | W/m·K |
| k_clad (M5) | 16.414 | 16.414 | W/m·K |

---

## 5. Radyal Sıcaklık Profili — Seçilmiş Veri Noktaları

### Nominal Durum (q' = 8.20 kW/m)

| r (mm) | T (°C) | Bölge |
|--------|--------|-------|
| 0.000 | 416.2 | Yakıt merkezi |
| 1.014 | 409.8 | Yakıt |
| 2.029 | 390.6 | Yakıt |
| 3.043 | 358.7 | Yakıt |
| 4.058 | 313.9 | Yakıt yüzeyi |
| 4.091 | 274.7 | Gap |
| 4.140 | 215.7 | Clad iç yüzey |
| 4.750 | 204.8 | Clad dış yüzey |
| 5.250 | 195.0 | Soğutucu |

### Maksimum Durum (q' = 15.26 kW/m)

| r (mm) | T (°C) | Bölge |
|--------|--------|-------|
| 0.000 | 593.7 | Yakıt merkezi |
| 1.014 | 582.6 | Yakıt |
| 2.029 | 549.3 | Yakıt |
| 3.043 | 493.9 | Yakıt |
| 4.058 | 416.4 | Yakıt yüzeyi |
| 4.091 | 343.2 | Gap |
| 4.140 | 233.6 | Clad iç yüzey |
| 4.750 | 213.3 | Clad dış yüzey |
| 5.250 | 195.0 | Soğutucu |

---

## 6. SCADA/HMI Entegrasyonu

Analiz sonuçları Next.js 16 tabanlı HMI yazılımına entegre edilmiştir:

### 6.1 Sistem Mimarisi

```
FSAR Parametreleri
       ↓
lib/physics/npm77Geometry.ts     ← Geometri sabitleri
lib/physics/thermalConductivity.ts ← k(T) korelasyonları
lib/physics/fuelTempModel.ts     ← Hesaplama motoru
       ↓
app/api/fuel-temp/route.ts       ← REST API endpoint
       ↓
app/page.tsx                     ← HMI Dashboard
```

### 6.2 API Endpoint

**GET /api/fuel-temp** — Nominal ve maksimum sonuçları döndürür  
**POST /api/fuel-temp** — Özel q' ve T_coolant değerleri ile hesap yapar

```json
{
  "linearHeatRate": 15260,
  "coolantTemp": 195
}
```

### 6.3 HMI Özellikleri

- Gerçek zamanlı nominal / maksimum mod geçişi
- İnteraktif radyal T(r) profil grafiği (Recharts)
- Beş noktada sıcaklık göstergeleri
- UO₂ erime noktasına güvenlik marjı çubuğu
- Termal direnç dağılım grafiği
- Özel parametre hesap paneli
- FSAR referans geometri tablosu

---

## 7. Sonuçların Değerlendirmesi

### 7.1 Normal İşletim

Nominal koşullarda (q' = 8.20 kW/m) yakıt merkez sıcaklığı **416.2°C** olarak hesaplanmıştır. Bu değer:

- UO₂ erime sıcaklığının (2840°C) **%14.7'si** kadardır
- Güvenlik marjı **2423.8°C**'dir
- Literatür değerleriyle (300–600°C arası tipik PWR) uyumludur

### 7.2 Maksimum Güç

Maksimum koşullarda (q' = 15.26 kW/m) yakıt merkez sıcaklığı **593.7°C** olarak hesaplanmıştır. Bu değer:

- UO₂ erime sıcaklığının **%20.9'u** kadardır
- Güvenlik marjı **2246.3°C**'dir
- Yakıt bütünlüğü tamamen korunmaktadır

### 7.3 Kritik Gözlem: Gap Direnci

Termal direnç analizinde, He gap bölgesi toplam direncin yaklaşık %45'ini oluşturmaktadır. Bu durum yakıt-clad arasındaki ısı transferinin en kritik bölge olduğunu göstermekte ve gap kondüktansının (HGC) tasarım açısından önemini vurgulamaktadır.

---

## 8. Referanslar

1. IAEA-TECDOC-1534, "Thermophysical Properties Database of Materials for Light Water Reactors and Heavy Water Reactors", Vienna, 2006.
2. Incropera, F.P. & DeWitt, D.P., "Fundamentals of Heat and Mass Transfer", 7th Ed., Wiley, 2011.
3. NuScale Power, "NuScale Standard Plant Design Certification Application, Chapter 4: Reactor", NRC Docket No. 52-048.
4. NUREG/CR-6994, "MATPRO: A Library of Materials Properties for Light-Water-Reactor Accident Analysis", INL, 2010.
5. FRAMATOME, "M5® Alloy Cladding — Material Properties", Technical Report.

---

*Bu rapor Teknofest 2026 Nükleer Enstrümantasyon ve Kontrol Sistemleri kategorisi FDR belgesi için hazırlanmıştır.*  
*Hesaplama kodu: C:/Users/mahmu/Desktop/npm77-hmi/lib/physics/*
