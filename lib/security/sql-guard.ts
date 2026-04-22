import { DataCatalog } from "@/lib/catalog/types";

const BANNED_SQL_PATTERNS = [
  /\b(insert|update|delete|merge|drop|alter|truncate|create|grant|revoke)\b/i,
  /\b(exec(ute)?|sp_executesql|xp_|openrowset|openquery|bulk)\b/i,
  /\binto\s+#/i,
  /--/,
  /\/\*/,
  /;\s*\S+/,
  /\b(waitfor|backup|restore|dbcc|shutdown)\b/i
];

export function guardReadOnlySql(rawSql: string, catalog: DataCatalog) {
  const sql = rawSql.trim();

  if (!/^(select|with)\b/i.test(sql)) {
    throw new Error("Only a single SELECT statement or CTE SELECT is allowed.");
  }

  for (const pattern of BANNED_SQL_PATTERNS) {
    if (pattern.test(sql)) {
      throw new Error("The provided SQL contains blocked or unsafe syntax.");
    }
  }

  const sourceMatches = [...sql.matchAll(/\b(from|join)\s+([\[\]\w.]+)/gi)].map((match) =>
    match[2]?.replace(/\[|\]/g, "")
  );

  const allowedSources = new Set(
    catalog.sources.filter((source) => source.allowed).map((source) => source.name.toLowerCase())
  );

  for (const sourceName of sourceMatches) {
    if (!sourceName || !allowedSources.has(sourceName.toLowerCase())) {
      throw new Error(`Source "${sourceName}" is not in the whitelist.`);
    }
  }

  return true;
}
