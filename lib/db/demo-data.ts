import demoData from "@/data/demo/demo-data.json";

export type DemoDataStore = Record<string, Array<Record<string, unknown>>>;

export function getDemoData(): DemoDataStore {
  return demoData as DemoDataStore;
}
