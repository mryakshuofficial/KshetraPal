import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "kshetrapal-os",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
