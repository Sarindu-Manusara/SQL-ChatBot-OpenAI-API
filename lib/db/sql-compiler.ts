import { DataCatalog, JoinsConfig, MetricsConfig } from "@/lib/catalog/types";
import { env } from "@/lib/config/env";
import { ColumnRef, QueryFilter, QueryPlan } from "@/lib/db/query-plan";

export interface CompiledSql {
  sql: string;
  params: Array<{ name: string; value: unknown }>;
  sources: string[];
}

function quoteIdentifier(identifier: string) {
  return identifier
    .split(".")
    .map((part) => `[${part.replace(/]/g, "")}]`)
    .join(".");
}

function aliasFor(index: number) {
  return `s${index}`;
}

function ensureSourceExists(catalog: DataCatalog, sourceName: string) {
  const source = catalog.sources.find(
    (candidate) => candidate.name.toLowerCase() === sourceName.toLowerCase() && candidate.allowed
  );

  if (!source) {
    throw new Error(`Source "${sourceName}" is not allowed.`);
  }

  return source;
}

function ensureColumnExists(catalog: DataCatalog, ref: ColumnRef | QueryFilter) {
  const source = ensureSourceExists(catalog, ref.source);
  const column = source.columns.find(
    (candidate) => candidate.name.toLowerCase() === ref.column.toLowerCase()
  );

  if (!column) {
    throw new Error(`Column "${ref.source}.${ref.column}" is not allowed.`);
  }

  return column;
}

function resolveDatePreset(preset?: string) {
  const today = new Date();
  const start = new Date(today);
  const end = new Date(today);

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

function resolveJoins(
  plan: QueryPlan,
  joinsConfig: JoinsConfig,
  aliasMap: Map<string, string>
) {
  return plan.joins.map((joinId) => {
    const join = joinsConfig.joins.find((item) => item.id === joinId);
    if (!join) {
      throw new Error(`Join "${joinId}" is not configured.`);
    }

    const leftAlias = aliasMap.get(join.leftSource);
    const rightAlias = aliasMap.get(join.rightSource);

    if (!leftAlias || !rightAlias) {
      throw new Error(`Join "${joinId}" references sources outside the query.`);
    }

    return `${join.joinType.toUpperCase()} JOIN ${quoteIdentifier(join.rightSource)} ${rightAlias} ON ${leftAlias}.${quoteIdentifier(join.leftColumn)} = ${rightAlias}.${quoteIdentifier(join.rightColumn)}`;
  });
}

function buildFilterSql(
  filter: QueryFilter,
  aliasMap: Map<string, string>,
  params: Array<{ name: string; value: unknown }>,
  paramIndex: { value: number }
) {
  const alias = aliasMap.get(filter.source);
  if (!alias) {
    throw new Error(`Filter source "${filter.source}" is not part of the query.`);
  }

  const columnSql = `${alias}.${quoteIdentifier(filter.column)}`;

  if (filter.operator === "is_null") {
    return `${columnSql} IS NULL`;
  }

  if (filter.operator === "not_null") {
    return `${columnSql} IS NOT NULL`;
  }

  if (filter.operator === "between") {
    const left = `p${paramIndex.value++}`;
    const right = `p${paramIndex.value++}`;
    params.push({ name: left, value: filter.value });
    params.push({ name: right, value: filter.value2 });
    return `${columnSql} BETWEEN @${left} AND @${right}`;
  }

  if (filter.operator === "in") {
    const values = Array.isArray(filter.value) ? filter.value : [];
    if (!values.length) {
      throw new Error(`IN filters require at least one value.`);
    }
    const names = values.map((value) => {
      const paramName = `p${paramIndex.value++}`;
      params.push({ name: paramName, value });
      return `@${paramName}`;
    });
    return `${columnSql} IN (${names.join(", ")})`;
  }

  const paramName = `p${paramIndex.value++}`;
  params.push({ name: paramName, value: filter.value });

  const operatorMap: Record<string, string> = {
    eq: "=",
    neq: "!=",
    gt: ">",
    gte: ">=",
    lt: "<",
    lte: "<=",
    like: "LIKE"
  };

  return `${columnSql} ${operatorMap[filter.operator]} @${paramName}`;
}

function metricExpression(
  metricId: string,
  outputAlias: string | undefined,
  metricsConfig: MetricsConfig,
  aliasMap: Map<string, string>
) {
  const metric = metricsConfig.metrics.find((item) => item.id === metricId);
  if (!metric) {
    throw new Error(`Metric "${metricId}" is not configured.`);
  }

  const alias = aliasMap.get(metric.source);
  if (!alias) {
    throw new Error(`Metric "${metricId}" requires source "${metric.source}" to be selected.`);
  }

  if (metric.aggregation === "count") {
    return `COUNT_BIG(*) AS [${(outputAlias ?? metric.id).replace(/]/g, "")}]`;
  }

  if (!metric.column) {
    throw new Error(`Metric "${metric.id}" requires a column definition.`);
  }

  const columnSql = `${alias}.${quoteIdentifier(metric.column)}`;
  return `${metric.aggregation.toUpperCase()}(${columnSql}) AS [${(outputAlias ?? metric.id).replace(/]/g, "")}]`;
}

export function compileQueryPlanToSql(
  plan: QueryPlan,
  catalog: DataCatalog,
  metricsConfig: MetricsConfig,
  joinsConfig: JoinsConfig
): CompiledSql {
  if (!plan.targetSources.length) {
    throw new Error("A query plan needs at least one target source.");
  }

  const sources = [...new Set(plan.targetSources)];
  sources.forEach((source) => ensureSourceExists(catalog, source));

  [...plan.selectedColumns, ...plan.groupBy, ...plan.filters].forEach((ref) =>
    ensureColumnExists(catalog, ref)
  );

  const limit = Math.min(plan.limit || env.DEFAULT_QUERY_ROW_LIMIT, env.MAX_QUERY_ROW_LIMIT);
  const baseSource = sources[0]!;
  const aliasMap = new Map<string, string>(sources.map((source, index) => [source, aliasFor(index)]));
  const params: Array<{ name: string; value: unknown }> = [];
  const paramIndex = { value: 0 };

  const baseFrom = `${quoteIdentifier(baseSource)} ${aliasMap.get(baseSource)}`;
  const joins = resolveJoins(plan, joinsConfig, aliasMap);

  const selectParts: string[] = [];
  const seenSelectAliases = new Set<string>();

  const selectedColumns: ColumnRef[] = plan.selectedColumns.length
    ? plan.selectedColumns
    : plan.groupBy.length
      ? plan.groupBy
      : ensureSourceExists(catalog, baseSource)
          .columns.filter((column) => column.selectable)
          .slice(0, 6)
          .map((column) => ({ source: baseSource, column: column.name }));

  for (const ref of selectedColumns) {
    const alias = aliasMap.get(ref.source);
    if (!alias) {
      throw new Error(`Source "${ref.source}" is not part of the query.`);
    }
    const outputAlias = ref.alias ?? `${ref.source.split(".").pop()}_${ref.column}`;
    if (!seenSelectAliases.has(outputAlias)) {
      selectParts.push(
        `${alias}.${quoteIdentifier(ref.column)} AS [${outputAlias.replace(/]/g, "")}]`
      );
      seenSelectAliases.add(outputAlias);
    }
  }

  for (const metric of plan.metrics) {
    selectParts.push(metricExpression(metric.id, metric.alias, metricsConfig, aliasMap));
  }

  for (const aggregation of plan.aggregations) {
    const alias = aliasMap.get(aggregation.source);
    if (!alias) {
      throw new Error(`Aggregation source "${aggregation.source}" is not part of the query.`);
    }
    const columnSql = aggregation.column
      ? `${alias}.${quoteIdentifier(aggregation.column)}`
      : "*";
    const functionName = aggregation.function === "count" ? "COUNT_BIG" : aggregation.function.toUpperCase();
    selectParts.push(`${functionName}(${columnSql}) AS [${aggregation.alias.replace(/]/g, "")}]`);
  }

  const whereParts: string[] = [];
  for (const filter of plan.filters) {
    whereParts.push(buildFilterSql(filter, aliasMap, params, paramIndex));
  }

  if (plan.dateRange) {
    const dateAlias = aliasMap.get(plan.dateRange.source);
    if (!dateAlias) {
      throw new Error(`Date source "${plan.dateRange.source}" is not part of the query.`);
    }

    const preset = resolveDatePreset(plan.dateRange.preset);
    const startValue = plan.dateRange.start ? new Date(plan.dateRange.start) : preset?.start;
    const endValue = plan.dateRange.end ? new Date(plan.dateRange.end) : preset?.end;

    if (startValue) {
      const paramName = `p${paramIndex.value++}`;
      params.push({ name: paramName, value: startValue.toISOString() });
      whereParts.push(`${dateAlias}.${quoteIdentifier(plan.dateRange.column)} >= @${paramName}`);
    }

    if (endValue) {
      const paramName = `p${paramIndex.value++}`;
      params.push({ name: paramName, value: endValue.toISOString() });
      whereParts.push(`${dateAlias}.${quoteIdentifier(plan.dateRange.column)} < @${paramName}`);
    }
  }

  const groupBySql = plan.groupBy.length
    ? ` GROUP BY ${plan.groupBy
        .map((ref) => `${aliasMap.get(ref.source)}.${quoteIdentifier(ref.column)}`)
        .join(", ")}`
    : "";

  const validOrderFields = new Set([
    ...selectedColumns.map((ref) => ref.alias ?? `${ref.source.split(".").pop()}_${ref.column}`),
    ...plan.metrics.map((metric) => metric.alias ?? metric.id),
    ...plan.aggregations.map((aggregation) => aggregation.alias)
  ]);

  const orderBySql = plan.orderBy.length
    ? ` ORDER BY ${plan.orderBy
        .filter((item) => validOrderFields.has(item.field))
        .map((item) => `[${item.field.replace(/]/g, "")}] ${item.direction.toUpperCase()}`)
        .join(", ")}`
    : "";

  return {
    sql: [
      `SELECT TOP (${limit})`,
      selectParts.join(",\n       "),
      `FROM ${baseFrom}`,
      joins.length ? joins.join("\n") : "",
      whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "",
      groupBySql,
      orderBySql
    ]
      .filter(Boolean)
      .join("\n"),
    params,
    sources
  };
}
