/** One place for errors and timings. Point OTEL_EXPORTER_OTLP_ENDPOINT at a collector to send them there as well; without it they go to the console. */
type Fields = Record<string, string | number | boolean | null | undefined>;
export interface Reporter { event(name: string, fields?: Fields): void; error(name: string, error: unknown, fields?: Fields): void }
const line = (level: string, name: string, f: Fields) => JSON.stringify({ time: new Date().toISOString(), level, name, ...f });
const send = (name: string, level: number, f: Fields) => {
  const url = process.env['OTEL_EXPORTER_OTLP_ENDPOINT'];
  if (!url) return;
  const attributes = Object.entries(f).map(([key, v]) => ({ key, value: { stringValue: String(v) } }));
  void fetch(`${url}/v1/logs`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(3000), body: JSON.stringify({ resourceLogs: [{ resource: { attributes: [{ key: 'service.name', value: { stringValue: 'web' } }] }, scopeLogs: [{ logRecords: [{ timeUnixNano: `${Date.now()}000000`, severityNumber: level, body: { stringValue: name }, attributes }] }] }] }) }).catch(() => {});
};
export const report: Reporter = {
  event: (name, f = {}) => { if (process.env['LOG_EVENTS']) console.info(line('info', name, f)); send(name, 9, f); },
  error: (name, e, f = {}) => { const x = { ...f, message: e instanceof Error ? e.message : String(e) }; console.error(line('error', name, x)); send(name, 17, x); },
};
