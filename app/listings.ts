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
