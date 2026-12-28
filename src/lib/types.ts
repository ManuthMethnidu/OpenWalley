export type RecordCategory = "Food" | "Travel" | "Other" | "Income" | "Transfer" | "Opening";

export interface LedgerRecord {
  id: string;
  title: string;
  category: RecordCategory;
  account: string;
  destination?: string;
  cents: number;
  dateTime?: string;
  day?: number;
  label?: string;
  metadata?: Record<string, string>;
}

export interface LedgerPreferences {
  currency: string;
  accounts: string[];
}

export interface DeviceProfile {
  name: string;
  age?: string | number | null;
  currency?: string;
  bank?: boolean;
  legacyOpening?: boolean;
}

export interface CollectionItem {
  title: string;
  fields: Record<string, any>;
  screen?: number;
}

export interface ShoppingItem {
  name: string;
  price: number;
  done?: boolean;
}

export interface ScreenState {
  forms?: Record<number, Record<string, any>>;
  collections?: Record<string, CollectionItem[]>;
  items?: Record<string, ShoppingItem[]>;
  lastList?: string;
  goalSaved?: number;
  goalStatus?: string;
  ratePair?: string;
  dashboardPeriod?: string;
  editingItem?: { collection: string; title: string };
}

export interface ExchangeRatesSnapshot {
  base: "USD";
  date: string;
  rates: Record<string, number>;
  stale?: boolean;
  savedAt?: number;
  offline?: boolean;
}

export interface SyncConflict {
  id: string;
  local?: LedgerRecord;
  remote?: LedgerRecord;
}

export interface SyncResult {
  count?: number;
  conflicts: SyncConflict[];
  currency?: string;
  convertedFrom?: string | null;
}

export interface QuickLinksState {
  pins: string[];
  recent: string[];
  hidden: string[];
  suggest: boolean;
}
