import { NextResponse } from "next/server";

import { AccessError, assertAdmin } from "@/lib/access";
import { getSession } from "@/lib/auth";
import { getBrand, getDaily, getFlags, getWeeks } from "@/lib/data";
import { blendedCpaNewCustomers, totalSpend } from "@/lib/metrics";

type Params = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    assertAdmin(session);

    const { slug } = await params;
    const brand = getBrand(slug);
    if (!brand) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    const weeks = getWeeks(slug);
    const daily = getDaily(slug);
    const flags = getFlags(slug);

    return NextResponse.json({
      brand,
      weeks,
      daily,
      flags,
      summary: {
        totalSpend: totalSpend(weeks),
        blendedCpaNew: blendedCpaNewCustomers(weeks),
      },
    });
  } catch (err) {
    if (err instanceof AccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
