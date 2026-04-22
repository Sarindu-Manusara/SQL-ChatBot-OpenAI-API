const counters = new Map<string, number>();
const timings = new Map<string, number[]>();

export function incrementMetric(name: string, value = 1) {
  counters.set(name, (counters.get(name) ?? 0) + value);
}

export function observeDuration(name: string, valueMs: number) {
  const current = timings.get(name) ?? [];
  current.push(valueMs);
  if (current.length > 200) {
    current.shift();
  }
  timings.set(name, current);
}

export function metricsSnapshot() {
  const durationStats = [...timings.entries()].reduce<Record<string, unknown>>(
    (acc, [name, values]) => {
      const total = values.reduce((sum, value) => sum + value, 0);
      acc[name] = {
        count: values.length,
        avgMs: values.length ? Math.round(total / values.length) : 0,
        maxMs: values.length ? Math.max(...values) : 0
      };
      return acc;
    },
    {}
  );

  return {
    counters: Object.fromEntries(counters.entries()),
    durations: durationStats,
    generatedAt: new Date().toISOString()
  };
}
