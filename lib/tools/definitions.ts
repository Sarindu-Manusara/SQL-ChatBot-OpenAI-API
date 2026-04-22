export const toolDefinitions = {
  get_data_catalog: {
    type: "function",
    name: "get_data_catalog",
    description:
      "Return a compact curated summary of allowed tables, views, columns, joins, metrics, and business meanings.",
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false
    },
    strict: true
  },
  get_schema_sample: {
    type: "function",
    name: "get_schema_sample",
    description: "Return safe sample rows and column metadata for one allowed source.",
    parameters: {
      type: "object",
      properties: {
        source: {
          type: "string",
          description: "Whitelisted table or view name"
        }
      },
      required: ["source"],
      additionalProperties: false
    },
    strict: true
  },
  run_readonly_sql: {
    type: "function",
    name: "run_readonly_sql",
    description:
      "Compile and execute a structured query plan against whitelisted SQL sources using parameterized read-only SQL.",
    parameters: {
      type: "object",
      properties: {
        intent: { type: "string" },
        targetSources: { type: "array", items: { type: "string" } },
        selectedColumns: {
          type: "array",
          items: {
            type: "object",
            properties: {
              source: { type: "string" },
              column: { type: "string" },
              alias: { type: "string" }
            },
            required: ["source", "column"],
            additionalProperties: false
          }
        },
        metrics: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              alias: { type: "string" }
            },
            required: ["id"],
            additionalProperties: false
          }
        },
        aggregations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              source: { type: "string" },
              column: { type: "string" },
              function: { type: "string" },
              alias: { type: "string" }
            },
            required: ["source", "function", "alias"],
            additionalProperties: false
          }
        },
        filters: {
          type: "array",
          items: {
            type: "object",
            properties: {
              source: { type: "string" },
              column: { type: "string" },
              operator: { type: "string" },
              value: {
                oneOf: [
                  { type: "string" },
                  { type: "number" },
                  { type: "boolean" },
                  {
                    type: "array",
                    items: {
                      oneOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }]
                    }
                  }
                ]
              },
              value2: {
                oneOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }]
              }
            },
            required: ["source", "column", "operator"],
            additionalProperties: false
          }
        },
        dateRange: {
          type: "object",
          properties: {
            source: { type: "string" },
            column: { type: "string" },
            preset: { type: "string" },
            start: { type: "string" },
            end: { type: "string" }
          },
          required: ["source", "column"],
          additionalProperties: false
        },
        groupBy: {
          type: "array",
          items: {
            type: "object",
            properties: {
              source: { type: "string" },
              column: { type: "string" },
              alias: { type: "string" }
            },
            required: ["source", "column"],
            additionalProperties: false
          }
        },
        orderBy: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string" },
              direction: { type: "string" }
            },
            required: ["field", "direction"],
            additionalProperties: false
          }
        },
        limit: { type: "integer" },
        joins: { type: "array", items: { type: "string" } },
        comparisonMode: { type: "string" },
        followUpContextNeeded: { type: "boolean" }
      },
      required: ["intent", "targetSources"],
      additionalProperties: false
    },
    strict: true
  },
  run_whitelisted_sql: {
    type: "function",
    name: "run_whitelisted_sql",
    description:
      "Execute a single validated read-only SELECT statement against whitelisted sources. Use only when explicitly enabled.",
    parameters: {
      type: "object",
      properties: {
        rawSql: { type: "string" }
      },
      required: ["rawSql"],
      additionalProperties: false
    },
    strict: true
  },
  semantic_search: {
    type: "function",
    name: "semantic_search",
    description:
      "Search indexed long-text content using embeddings and return the most relevant matches with metadata.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string" },
        source: { type: "string" },
        column: { type: "string" },
        topK: { type: "integer" }
      },
      required: ["query"],
      additionalProperties: false
    },
    strict: true
  },
  summarize_results: {
    type: "function",
    name: "summarize_results",
    description:
      "Create a concise deterministic summary over rows or matches before the final user-facing answer is written.",
    parameters: {
      type: "object",
      properties: {
        userQuestion: { type: "string" },
        data: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: true
          }
        }
      },
      required: ["userQuestion", "data"],
      additionalProperties: false
    },
    strict: true
  },
  get_kpi_shortcuts: {
    type: "function",
    name: "get_kpi_shortcuts",
    description:
      "Run prebuilt KPI shortcuts for common metrics like revenue, refunds, top customers, or branch comparison.",
    parameters: {
      type: "object",
      properties: {
        metricName: { type: "string" },
        datePreset: { type: "string" },
        filterSource: { type: "string" },
        filterColumn: { type: "string" },
        filterValue: { type: "string" }
      },
      required: ["metricName"],
      additionalProperties: false
    },
    strict: true
  },
  explain_unanswerable_request: {
    type: "function",
    name: "explain_unanswerable_request",
    description:
      "Return a short explanation when a request is unsafe, unsupported, or impossible with the current catalog.",
    parameters: {
      type: "object",
      properties: {
        reason: { type: "string" }
      },
      required: ["reason"],
      additionalProperties: false
    },
    strict: true
  }
} as const;
