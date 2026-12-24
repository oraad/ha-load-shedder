import { LoadShedderHouseholdCard } from "./card/load-shedder-household-card";

interface CustomCardEntry {
  type: string;
  name: string;
  description: string;
  preview: boolean;
  documentationURL: string;
}

const TYPE = "load-shedder-household-card";
const globalCards = window as unknown as { customCards?: CustomCardEntry[] };

globalCards.customCards = globalCards.customCards ?? [];
if (!globalCards.customCards.some((card) => card.type === TYPE)) {
  globalCards.customCards.push({
    type: TYPE,
    name: "Load Shedder household",
    description: "Supply, loads, pause and generators of a Load Shedder site, for the household.",
    preview: false,
    documentationURL: "https://github.com/oraad/ha-load-shedder",
  });
}

export { LoadShedderHouseholdCard };
