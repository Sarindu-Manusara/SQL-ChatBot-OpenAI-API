import { getDataCatalog } from "@/lib/catalog/loader";
import { env } from "@/lib/config/env";
import { executeSql } from "@/lib/db/mssql";

interface TableRow {
  TABLE_SCHEMA: string;
  TABLE_NAME: string;
  TABLE_TYPE: string;
}

interface ColumnRow {
  TABLE_SCHEMA: string;
  TABLE_NAME: string;
  COLUMN_NAME: string;
  DATA_TYPE: string;
}

interface KeyRow {
  FK_NAME: string;
  LEFT_SCHEMA: string;
  LEFT_TABLE: string;
  LEFT_COLUMN: string;
  RIGHT_SCHEMA: string;
  RIGHT_TABLE: string;
  RIGHT_COLUMN: string;
}

export async function introspectSchema() {
  if (env.DEMO_MODE) {
    const catalog = await getDataCatalog();
    return {
      mode: "demo",
      suggestedCatalog: catalog,
      relationships: []
    };
  }

  const tables = (
    await executeSql(
      `
        SELECT TABLE_SCHEMA, TABLE_NAME, TABLE_TYPE
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_TYPE IN ('BASE TABLE', 'VIEW')
        ORDER BY TABLE_SCHEMA, TABLE_NAME
      `,
      []
    )
  ).rows as TableRow[];

  const columns = (
    await executeSql(
      `
        SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION
      `,
      []
    )
  ).rows as ColumnRow[];

  const relationships = (
    await executeSql(
      `
        SELECT
          fk.name AS FK_NAME,
          SCHEMA_NAME(parent.schema_id) AS LEFT_SCHEMA,
          parent.name AS LEFT_TABLE,
          pc.name AS LEFT_COLUMN,
          SCHEMA_NAME(ref.schema_id) AS RIGHT_SCHEMA,
          ref.name AS RIGHT_TABLE,
          rc.name AS RIGHT_COLUMN
        FROM sys.foreign_keys fk
        INNER JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
        INNER JOIN sys.tables parent ON fkc.parent_object_id = parent.object_id
        INNER JOIN sys.columns pc ON fkc.parent_object_id = pc.object_id AND fkc.parent_column_id = pc.column_id
        INNER JOIN sys.tables ref ON fkc.referenced_object_id = ref.object_id
        INNER JOIN sys.columns rc ON fkc.referenced_object_id = rc.object_id AND fkc.referenced_column_id = rc.column_id
        ORDER BY fk.name
      `,
      []
    )
  ).rows as KeyRow[];

  const grouped = new Map<string, ColumnRow[]>();
  columns.forEach((column) => {
    const key = `${column.TABLE_SCHEMA}.${column.TABLE_NAME}`;
    const bucket = grouped.get(key) ?? [];
    bucket.push(column);
    grouped.set(key, bucket);
  });

  const suggestedCatalog = {
    version: 1,
    defaultSource: tables[0] ? `${tables[0].TABLE_SCHEMA}.${tables[0].TABLE_NAME}` : undefined,
    sources: tables.map((table) => {
      const name = `${table.TABLE_SCHEMA}.${table.TABLE_NAME}`;
      return {
        name,
        type: table.TABLE_TYPE === "VIEW" ? "view" : "table",
        allowed: false,
        description: `Describe the business meaning of ${name}.`,
        businessQuestions: [],
        primaryKey: grouped.get(name)?.[0]?.COLUMN_NAME ?? "id",
        defaultDateColumn: grouped
          .get(name)
          ?.find((column) => /date|time/i.test(column.COLUMN_NAME))?.COLUMN_NAME,
        defaultLimit: 100,
        columns: (grouped.get(name) ?? []).map((column) => ({
          name: column.COLUMN_NAME,
          dataType: column.DATA_TYPE,
          description: `Describe ${column.COLUMN_NAME}.`,
          selectable: true,
          filterable: true,
          groupable: !/text|ntext|image/i.test(column.DATA_TYPE)
        })),
        semanticColumns: (grouped.get(name) ?? [])
          .filter((column) => /text|char/i.test(column.DATA_TYPE))
          .map((column) => column.COLUMN_NAME),
        synonyms: [],
        joinHints: relationships
          .filter(
            (relationship) =>
              `${relationship.LEFT_SCHEMA}.${relationship.LEFT_TABLE}` === name ||
              `${relationship.RIGHT_SCHEMA}.${relationship.RIGHT_TABLE}` === name
          )
          .map(
            (relationship) =>
              `${relationship.LEFT_SCHEMA}.${relationship.LEFT_TABLE}.${relationship.LEFT_COLUMN} = ${relationship.RIGHT_SCHEMA}.${relationship.RIGHT_TABLE}.${relationship.RIGHT_COLUMN}`
          )
      };
    })
  };

  return {
    mode: "mssql",
    suggestedCatalog,
    relationships
  };
}
