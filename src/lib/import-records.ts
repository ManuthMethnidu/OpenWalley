import type { LedgerRecord, RecordCategory } from "./types";

export function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === ",") {
      row.push(field.trim());
      field = "";
    } else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (quoted) throw new Error("A CSV field has an unclosed quote.");
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function importAccounts(rows: LedgerRecord[], initial: string[]): string[] {
  const accounts = [...new Set([...initial, ...rows.flatMap((r) => [r.account, r.destination]).filter((x): x is string => Boolean(x))])];
  if (accounts.length > 100) throw new Error("Choose a file with fewer accounts. The ledger supports 100 accounts.");
  return accounts;
}

export function parseImportedRecords(text: string, isJson: boolean, currency: string, existingAccounts: string[]): LedgerRecord[] {
  const cleaned = text.replace(/^\uFEFF/, "");
  let items: any[];
  if (isJson) {
    const parsed = JSON.parse(cleaned);
    items = Array.isArray(parsed) ? parsed : parsed?.records;
  } else {
    const [header, ...rows] = csvRows(cleaned);
    const names = (header || []).map((s) => s.toLowerCase());
    const headerAmount = names.find((s) => /^amount \([a-z]{3}\)$/.test(s));
    if (headerAmount && headerAmount !== `amount (${currency.toLowerCase()})`) {
      throw new Error(`Choose a file in ${currency}. Currency conversion is unavailable.`);
    }
    if (!names.some((s) => ["name", "title", "description"].includes(s)) || !(names.includes("amount") || headerAmount)) {
      throw new Error("Include Name and Amount columns. Use a minus sign for expenses.");
    }
    items = rows.map((row) => {
      const r = Object.fromEntries(names.map((key, i) => [key, row[i] || ""]));
      const amount = r.amount || (headerAmount ? r[headerAmount] : "");
      return {
        title: r.name || r.title || r.description,
        account: r.account,
        category: r.category,
        cents: /^[+-]?\d+(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : NaN,
        destination: r.destination,
        dateTime: r.date || r.datetime,
      };
    });
  }
  if (!Array.isArray(items) || !items.length || items.length > 10000) {
    throw new Error("Choose a file with 1–10,000 records.");
  }
  const known: RecordCategory[] = ["Opening", "Transfer", "Income", "Food", "Travel", "Other"];
  const validName = (name: unknown): name is string =>
    typeof name === "string" && name.trim() === name && name.length > 0 && name.length <= 48 && !(name in Object.prototype) && name !== "All accounts";

  const records: LedgerRecord[] = items.map((r, i) => {
    const invalid = (reason: string): never => {
      throw new Error(`Record ${i + 1}: ${reason}`);
    };
    if (!r || typeof r.title !== "string" || !r.title.trim()) invalid("a name is required.");
    if (!Number.isSafeInteger(r.cents) || !r.cents || Math.abs(r.cents) >= 100000000000) {
      invalid("enter a nonzero amount with up to two decimals.");
    }
    const account = r.account || "Cash";
    if (!validName(account)) invalid("invalid account name.");
    const originalCategory = String(r.category || "").trim();
    const category: RecordCategory =
      known.find((name) => name.toLowerCase() === originalCategory.toLowerCase()) || (r.cents > 0 ? "Income" : "Other");
    const transfer = category === "Transfer";
    if (category !== "Opening" && (category === "Income") !== r.cents > 0) invalid("check the sign of the amount.");
    const destination = transfer
      ? r.destination || (account === "Cash" ? "Bank" : account === "Bank" ? "Cash" : "")
      : undefined;
    if (transfer && (!validName(destination) || destination === account)) invalid("invalid transfer destination.");
    let dateTime = r.dateTime || (r.day ? `2026-12-${String(r.day).padStart(2, "0")}` : "");
    if (
      dateTime &&
      (!/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?)?$/.test(dateTime) ||
        !Number.isFinite(Date.parse(dateTime)) ||
        new Date(`${dateTime.slice(0, 10)}T00:00:00Z`).toISOString().slice(0, 10) !== dateTime.slice(0, 10))
    ) {
      invalid("use YYYY-MM-DD for dates.");
    }
    return {
      id: `import-${Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-")}`,
      title: r.title.trim(),
      account,
      category,
      label: r.label || (category === originalCategory ? "" : originalCategory),
      cents: r.cents,
      destination,
      dateTime,
    };
  });
  importAccounts(records, existingAccounts);
  return records;
}

export function exportRecordsCsv(rows: LedgerRecord[], currency: string): void {
  const header = ["Name", "Account", "Category", `Amount (${currency})`, "Date", "Destination"];
  const data = rows.map((r) => [
    r.title,
    r.account,
    r.category,
    r.cents / 100,
    r.dateTime || `2026-12-${String(r.day || 1).padStart(2, "0")}`,
    r.destination || "",
  ]);
  const csvCell = (v: string | number) =>
    typeof v === "number" ? String(v) : `"${String(v).replace(/^([=+@-])/, "'$1").replaceAll('"', '""')}"`;
  const content = [header, ...data].map((r) => r.map(csvCell).join(",")).join("\n");
  const fileName = "openwalley-records.csv";
  const mimeType = "text/csv";
  const exporter = (window as any).Capacitor?.Plugins?.LedgerExport;
  if (exporter?.save) {
    exporter.save({ content, fileName, mimeType }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRecordsXml(rows: LedgerRecord[], currency: string): void {
  const header = ["Name", "Account", "Category", `Amount (${currency})`, "Date", "Destination"];
  const data = rows.map((r) => [
    r.title,
    r.account,
    r.category,
    r.cents / 100,
    r.dateTime || `2026-12-${String(r.day || 1).padStart(2, "0")}`,
    r.destination || "",
  ]);
  const xmlCell = (v: string | number) =>
    `<Cell><Data ss:Type="${typeof v === "number" ? "Number" : "String"}">${String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</Data></Cell>`;
  const content = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Records"><Table>${[header, ...data].map((r) => `<Row>${r.map(xmlCell).join("")}</Row>`).join("")}</Table></Worksheet></Workbook>`;
  const fileName = "openwalley-records.xml";
  const mimeType = "application/xml";
  const exporter = (window as any).Capacitor?.Plugins?.LedgerExport;
  if (exporter?.save) {
    exporter.save({ content, fileName, mimeType }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
