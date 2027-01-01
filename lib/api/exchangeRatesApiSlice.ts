import { apiSlice } from "./apiSlice";

export interface ExchangeRates {
  base: string;
  rates: Record<string, number>;
  updated_at: string;
}

// Estimate-only rates (cached 12 h on the server). Never used to charge anyone.
export const exchangeRatesApiSlice = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getExchangeRates: builder.query<ExchangeRates, { base: string; to: string }>({
      query: ({ base, to }) => ({ url: "/exchange-rates/", params: { base, to } }),
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const { useGetExchangeRatesQuery } = exchangeRatesApiSlice;
