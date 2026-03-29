export type Country = {
  id: string;
  name: string;
  region?: {
    id: string;
    value: string;
  };
};

export type Indicator = {
  id: string;
  name: string;
  sourceNote?: string;
  sourceOrganization?: string;
};

export type IndicatorPoint = {
  countryiso3code: string;
  date: string;
  value: number | null;
  indicator: {
    id: string;
    value: string;
  };
  country: {
    id: string;
    value: string;
  };
};

export type WatchlistItem = {
  id: string;
  indicatorId: string;
  indicatorName: string;
  countries: string[];
  yearStart: number;
  yearEnd: number;
  note: string;
  createdAt: string;
};
