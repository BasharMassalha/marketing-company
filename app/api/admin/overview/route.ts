import { NextResponse } from "next/server";

import { AccessError, assertAdmin } from "@/lib/access";
import { getSession } from "@/lib/auth";
import { getBrands, getFlags, getMeta, getWeeks } from "@/lib/data";
import {
  blendedCpaNewCustomers,
  latestWeek,
  totalSpend,
} from "@/lib/metrics";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    assertAdmin(session);

    const brands = getBrands();
    const flags = getFlags();
    const meta = getMeta();

    const portfolio = brands.map((brand) => {
      const weeks = getWeeks(brand.slug);
      const latest = latestWeek(weeks);
      return {
        slug: brand.slug,
        name: brand.name,
        accountManager: brand.accountManager,
        targetCpaNewCustomer: brand.targetCpaNewCustomer,
        latestBalance: latest?.brandBalance ?? null,
        latestWeek: latest?.week ?? null,
        latestCpaNew: latest?.cpaNewCustomers ?? null,
        blendedCpaNew: blendedCpaNewCustomers(weeks),
        totalSpend: totalSpend(weeks),
        flagCount: flags.filter((f) => f.brand === brand.slug).length,
        hasDaily: brand.hasDaily,
      };
    });

    return NextResponse.json({
      meta: {
        asOf: meta.asOf,
        dataThrough: meta.dataThrough,
      },
      portfolio,
      flags,
    });
  } catch (err) {
    if (err instanceof AccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
