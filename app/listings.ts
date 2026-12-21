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

type Listing = {
  id: string;
  market: Market;
  name: string;
  neighborhood: string;
  bedrooms: number;
  monthlyRent: number;
  availableFrom: string;
  availableUntil: string;
  minimumNights: number;
  deposit: number;
};

export const listings: Listing[] = [
  { id: "kimihurura", market: "kigali", name: "Garden apartment", neighborhood: "Kimihurura",
    bedrooms: 1, monthlyRent: 700_000, availableFrom: "2026-01-01",
    availableUntil: "2028-01-01", minimumNights: 30, deposit: 350_000 },
  { id: "remera", market: "kigali", name: "Two-bedroom home", neighborhood: "Remera",
    bedrooms: 2, monthlyRent: 950_000, availableFrom: "2026-01-01",
    availableUntil: "2028-01-01", minimumNights: 60, deposit: 475_000 },
  { id: "gazcue", market: "santo-domingo", name: "Balcony studio", neighborhood: "Gazcue",
    bedrooms: 0, monthlyRent: 39_000, availableFrom: "2026-01-01",
    availableUntil: "2028-01-01", minimumNights: 30, deposit: 19_500 },
  { id: "los-jardines", market: "santiago", name: "Courtyard apartment", neighborhood: "Los Jardines",
    bedrooms: 1, monthlyRent: 32_000, availableFrom: "2026-01-01",
    availableUntil: "2028-01-01", minimumNights: 30, deposit: 16_000 },
];

export function formatRent(amount: number, market: Market) {
  const { currency, locale } = markets[market];
  return new Intl.NumberFormat(locale, {
    style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 0,
  }).format(amount);
}
