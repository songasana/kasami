export const markets = {
  kigali: { city: "Kigali", country: "Rwanda", currency: "RWF", locale: "en-RW" },
  "santo-domingo": {
    city: "Santo Domingo", country: "Dominican Republic", currency: "DOP", locale: "es-DO",
  },
  santiago: {
    city: "Santiago", country: "Dominican Republic", currency: "DOP", locale: "es-DO",
  },
} as const;

export type Market = keyof typeof markets;

export function formatRent(amount: number, market: Market) {
  const { currency, locale } = markets[market];
  return new Intl.NumberFormat(locale, {
    style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 0,
  }).format(amount);
}

export type Search = { market: Market; moveIn: string; moveOut: string; budget: string };
export type Query = Record<string, string | string[] | undefined>;

function date(value: Query[string]) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const parsed = new Date(value);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().startsWith(value) ? value : "";
}

export function readSearch(query: Query, fallback: Market = "kigali"): Search {
  const { market, budget } = query;
  const start = date(query.moveIn);
  const end = date(query.moveOut);
  const valid = start && end > start;
  return {
    market: typeof market === "string" && Object.hasOwn(markets, market) ? market as Market : fallback,
    budget: typeof budget === "string" && /^[1-9]\d{0,9}$/.test(budget) ? budget : "",
    moveIn: valid ? start : "",
    moveOut: valid ? end : "",
  };
}

export function queryString(search: Search) {
  return new URLSearchParams(Object.entries(search).filter(([, value]) => value)).toString();
}
