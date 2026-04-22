import { DataCatalog, JoinsConfig, MetricsConfig } from "@/lib/catalog/types";
import { ColumnRef, QueryPlan } from "@/lib/db/query-plan";
import { getDemoData } from "@/lib/db/demo-data";
import { compileQueryPlanToSql } from "@/lib/db/sql-compiler";

type FlatRow = Record<string, unknown>;

function flattenRow(source: string, row: Record<string, unknown>): FlatRow {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [`${source}.${key}`, value])
  );
}

function getValue(row: FlatRow, source: string, column: string) {
  return row[`${source}.${column}`];
}

function compare(left: unknown, operator: string, right: unknown, value2?: unknown) {
  switch (operator) {
    case "eq":
      return left === right;
    case "neq":
      return left !== right;
    case "gt":
      return Number(left) > Number(right);
    case "gte":
      return Number(left) >= Number(right);
    case "lt":
      return Number(left) < Number(right);
    case "lte":
      return Number(left) <= Number(right);
    case "like":
      return String(left ?? "")
        .toLowerCase()
        .includes(String(right ?? "").toLowerCase().replace(/%/g, ""));
    case "in":
      return Array.isArray(right) && right.includes(left as never);
    case "between":
      return Number(left) >= Number(right) && Number(left) <= Number(value2);
    case "is_null":
      return left == null;
    case "not_null":
      return left != null;
    default:
      return false;
  }
}

function resolveDatePreset(preset?: string) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  switch (preset) {
    case "today":
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(end.getUTCDate() + 1);
      end.setUTCHours(0, 0, 0, 0);
      return { start, end };
    case "yesterday":
      start.setUTCDate(start.getUTCDate() - 1);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCHours(0, 0, 0, 0);
      return { start, end };
    case "this_week": {
      const day = start.getUTCDay();
      const distance = (day + 6) % 7;
      start.setUTCDate(start.getUTCDate() - distance);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(start.getUTCDate() + 7);
      return { start, end };
    }
    case "last_week": {
      const day = start.getUTCDay();
      const distance = (day + 6) % 7;
      start.setUTCDate(start.getUTCDate() - distance - 7);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(start.getUTCDate() + 7);
      return { start, end };
    }
    case "this_month":
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCMonth(end.getUTCMonth() + 1, 1);
      end.setUTCHours(0, 0, 0, 0);
      return { start, end };
    case "last_month":
      start.setUTCMonth(start.getUTCMonth() - 1, 1);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(1);
      end.setUTCHours(0, 0, 0, 0);
      return { start, end };
    case "last_7_days":
      start.setUTCDate(start.getUTCDate() - 7);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(end.getUTCDate() + 1);
      end.setUTCHours(0, 0, 0, 0);
      return { start, end };
    case "last_30_days":
      start.setUTCDate(start.getUTCDate() - 30);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(end.getUTCDate() + 1);
      end.setUTCHours(0, 0, 0, 0);
      return { start, end };
    default:
      return null;
  }
}

function applyJoins(rows: FlatRow[], plan: QueryPlan, joinsConfig: JoinsConfig) {
  const dataset = getDemoData();
  let current = rows;

  for (const joinId of plan.joins) {
    const join = joinsConfig.joins.find((entry) => entry.id === joinId);
    if (!join) {
      throw new Error(`Demo join "${joinId}" is not configured.`);
    }

    const rightRows = (dataset[join.rightSource] ?? []).map((row) =>
      flattenRow(join.rightSource, row)
    );

    current = current.flatMap((leftRow) => {
      const matches = rightRows.filter(
        (rightRow) =>
          getValue(leftRow, join.leftSource, join.leftColumn) ===
          getValue(rightRow, join.rightSource, join.rightColumn)
      );

      if (!matches.length && join.joinType === "left") {
        return [leftRow];
      }

      return matches.map((rightRow) => ({
        ...leftRow,
        ...rightRow
      }));
    });
  }

  return current;
}

function aggregateRows(
  rows: FlatRow[],
  plan: QueryPlan,
  metricsConfig: MetricsConfig
): Array<Record<string, unknown>> {
  const groupBy = plan.groupBy;
  const grouped = new Map<string, FlatRow[]>();

  for (const row of rows) {
    const key = groupBy
      .map((ref) => String(getValue(row, ref.source, ref.column) ?? ""))
      .join("::");
    const bucket = grouped.get(key) ?? [];
    bucket.push(row);
    grouped.set(key, bucket);
  }

  return [...grouped.values()].map((groupRows) => {
    const result: Record<string, unknown> = {};

    for (const ref of groupBy) {
      result[ref.alias ?? `${ref.source.split(".").pop()}_${ref.column}`] = getValue(
        groupRows[0]!,
        ref.source,
        ref.column
      );
    }

    for (const ref of plan.selectedColumns) {
      const alias = ref.alias ?? `${ref.source.split(".").pop()}_${ref.column}`;
      result[alias] = getValue(groupRows[0]!, ref.source, ref.column);
    }

    for (const metricRef of plan.metrics) {
      const metric = metricsConfig.metrics.find((item) => item.id === metricRef.id);
      if (!metric) {
        continue;
      }

      if (metric.aggregation === "count") {
        result[metricRef.alias ?? metric.id] = groupRows.length;
        continue;
      }

      const values = groupRows.map((row) => Number(getValue(row, metric.source, metric.column!)));
      const sum = values.reduce((total, value) => total + value, 0);
      const value =
        metric.aggregation === "sum"
          ? sum
          : metric.aggregation === "avg"
            ? sum / (values.length || 1)
            : metric.aggregation === "min"
              ? Math.min(...values)
              : Math.max(...values);

      result[metricRef.alias ?? metric.id] = Number(value.toFixed(2));
    }

    for (const aggregation of plan.aggregations) {
      const values = aggregation.column
        ? groupRows.map((row) => Number(getValue(row, aggregation.source, aggregation.column!)))
        : [];
      const sum = values.reduce((total, value) => total + value, 0);
      let value: number;

      switch (aggregation.function) {
        case "count":
          value = groupRows.length;
          break;
        case "sum":
          value = sum;
          break;
        case "avg":
          value = sum / (values.length || 1);
          break;
        case "min":
          value = Math.min(...values);
          break;
        case "max":
          value = Math.max(...values);
          break;
      }

      result[aggregation.alias] = Number(value.toFixed(2));
    }

    return result;
  });
}

export function executeDemoQuery(
  plan: QueryPlan,
  catalog: DataCatalog,
  metricsConfig: MetricsConfig,
  joinsConfig: JoinsConfig
) {
  const compiled = compileQueryPlanToSql(plan, catalog, metricsConfig, joinsConfig);
  const dataset = getDemoData();
  const baseSource = plan.targetSources[0]!;
  const normalizedSelectedColumns: ColumnRef[] = plan.selectedColumns.length
    ? plan.selectedColumns
    : catalog.sources
        .find((source) => source.name === baseSource)
        ?.columns.filter((column) => column.selectable)
        .slice(0, 6)
        .map((column) => ({ source: baseSource, column: column.name })) ?? [];
  let rows = (dataset[baseSource] ?? []).map((row) => flattenRow(baseSource, row));

  rows = applyJoins(rows, plan, joinsConfig);

  rows = rows.filter((row) =>
    plan.filters.every((filter) =>
      compare(
        getValue(row, filter.source, filter.column),
        filter.operator,
        filter.value,
        filter.value2
      )
    )
  );

  if (plan.dateRange) {
    const preset = resolveDatePreset(plan.dateRange.preset);
    const startValue = plan.dateRange.start
      ? new Date(plan.dateRange.start)
      : preset?.start ?? null;
    const endValue = plan.dateRange.end ? new Date(plan.dateRange.end) : preset?.end ?? null;

    rows = rows.filter((row) => {
      const rawValue = getValue(row, plan.dateRange!.source, plan.dateRange!.column);
      const current = rawValue ? new Date(String(rawValue)) : null;
      if (!current) {
        return false;
      }

      if (startValue && current < startValue) {
        return false;
      }
      if (endValue && current >= endValue) {
        return false;
      }
      return true;
    });
  }

  let resultRows: Array<Record<string, unknown>>;

  if (plan.metrics.length || plan.aggregations.length || plan.groupBy.length) {
    resultRows = aggregateRows(rows, plan, metricsConfig);
  } else {
    resultRows = rows.map((row) => {
      const output: Record<string, unknown> = {};
      for (const ref of normalizedSelectedColumns) {
        output[ref.alias ?? `${ref.source.split(".").pop()}_${ref.column}`] = getValue(
          row,
          ref.source,
          ref.column
        );
      }
      return output;
    });
  }

  for (const order of [...plan.orderBy].reverse()) {
    resultRows.sort((a, b) => {
      const left = a[order.field];
      const right = b[order.field];
      if (left === right) {
        return 0;
      }
      const direction = order.direction === "asc" ? 1 : -1;
      return left! > right! ? direction : -direction;
    });
  }

  const limitedRows = resultRows.slice(0, plan.limit);

  return {
    rows: limitedRows,
    rowCount: limitedRows.length,
    sql: compiled.sql,
    params: compiled.params,
    sources: compiled.sources
  };
}
