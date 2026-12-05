import { NextResponse } from "next/server";

import {
  AccessError,
  assertCanAccessBrand,
  toBrandSafeBrand,
  toBrandSafeDaily,
  toBrandSafeWeeks,
} from "@/lib/access";
import { getSession } from "@/lib/auth";
import { getBrand, getDaily, getWeeks } from "@/lib/data";
import { blendedCpaNewCustomers, totalSpend } from "@/lib/metrics";

type Params = { params: Promise<{ slug: string }> };

/**
 * Brand (and admin QA) endpoint — always returns brand-safe projections.
 * Never includes costs, profit, internal comments, notes, or flags.
 */
export async function GET(_request: Request, { params }: Params) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { slug } = await params;
    assertCanAccessBrand(session, slug);

    const brand = getBrand(slug);
    if (!brand) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    const weeks = getWeeks(slug);
    const daily = getDaily(slug);

    return NextResponse.json({
      brand: toBrandSafeBrand(brand),
      weeks: toBrandSafeWeeks(weeks),
      daily: toBrandSafeDaily(daily),
      summary: {
        totalSpend: totalSpend(weeks),
        blendedCpaNew: blendedCpaNewCustomers(weeks),
        targetCpaNewCustomer: brand.targetCpaNewCustomer,
      },
    });
  } catch (err) {
    if (err instanceof AccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
