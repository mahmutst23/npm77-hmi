/**
 * API Route: /api/fuel-temp
 * NPM-77 yakıt merkez sıcaklığı hesaplama endpoint'i
 */

import { NextResponse } from "next/server";
import { calculateFuelCenterTemp, calculateNominalCase, calculateMaxCase } from "@/lib/physics/fuelTempModel";
import { NPM77_GEOMETRY } from "@/lib/physics/npm77Geometry";

export async function GET() {
  // Hem nominal hem maksimum sonuçları döndür
  const nominal = calculateNominalCase();
  const maximum = calculateMaxCase();

  return NextResponse.json({
    geometry: {
      fuelPelletDiameter_mm: NPM77_GEOMETRY.fuelPelletDiameter * 1000,
      cladOuterDiameter_mm: NPM77_GEOMETRY.cladOuterDiameter * 1000,
      gapThickness_mm: NPM77_GEOMETRY.gapThickness * 1000,
      cladThickness_mm: NPM77_GEOMETRY.cladThickness * 1000,
      activeFuelLength_mm: NPM77_GEOMETRY.activeFuelLength * 1000,
      fuelMaterial: NPM77_GEOMETRY.fuelMaterial,
      cladMaterial: NPM77_GEOMETRY.cladMaterial,
    },
    nominal,
    maximum,
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const linearHeatRate = Number(body.linearHeatRate);
    const coolantTemp = Number(body.coolantTemp);
    const filmCoefficient = body.filmCoefficient ? Number(body.filmCoefficient) : undefined;

    // Basit doğrulama
    if (isNaN(linearHeatRate) || linearHeatRate <= 0 || linearHeatRate > 60000) {
      return NextResponse.json(
        { error: "linearHeatRate 0–60000 W/m arasında olmalı" },
        { status: 400 }
      );
    }
    if (isNaN(coolantTemp) || coolantTemp < 0 || coolantTemp > 350) {
      return NextResponse.json(
        { error: "coolantTemp 0–350 °C arasında olmalı" },
        { status: 400 }
      );
    }

    const result = calculateFuelCenterTemp({
      linearHeatRate,
      coolantTemp,
      filmCoefficient,
    });

    return NextResponse.json({ result, timestamp: new Date().toISOString() });
  } catch {
    return NextResponse.json(
      { error: "Hesaplama hatası — girilen değerleri kontrol edin" },
      { status: 500 }
    );
  }
}
