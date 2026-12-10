import type { MarketStandard } from "@kerfkit/core";

export interface RetailerLink {
  name: string;
  url: string;
}

export function getRetailerLinks(market: MarketStandard, query: string): RetailerLink[] {
  const q = encodeURIComponent(query);
  if (market === "us") {
    return [
      { name: "Home Depot", url: `https://www.homedepot.com/s/${q}` },
      { name: "Lowe's", url: `https://www.lowes.com/search?searchTerm=${q}` },
      { name: "Amazon", url: `https://www.amazon.com/s?k=${q}` },
    ];
  }
  if (market === "uk") {
    return [
      { name: "Screwfix", url: `https://www.screwfix.com/search?search=${q}` },
      { name: "B&Q", url: `https://www.diy.com/search?term=${q}` },
      { name: "Toolstation", url: `https://www.toolstation.com/search?q=${q}` },
    ];
  }
  return [
    { name: "Hornbach", url: `https://www.hornbach.de/s/${q}` },
    { name: "OBI", url: `https://www.obi.de/search/${q}/` },
    { name: "Leroy Merlin", url: `https://www.leroymerlin.es/buscador?q=${q}` },
  ];
}
