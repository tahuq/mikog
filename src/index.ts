// mikog: vtimezone stats
// Checks that each VEVENT's TZID references have a VTIMEZONE, and that lines are folded.
import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const VERSION = "0.3.6";

export type Status = "OK" | "WARN" | "FIXABLE";
export interface Finding { event: number; status: Status; text: string; tzids: string[] }

/** Join folded lines (a CRLF followed by space or tab continues the previous line). */
export function unfold(text: string): string[] {
  return text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
}

/** Defined time zones: every TZID property inside a VTIMEZONE block. */
export function definedZones(lines: string[]): Set<string> {
  const zones = new Set<string>();
  let inZone = false;
  for (const l of lines) {
    if (l === "BEGIN:VTIMEZONE") inZone = true;
    else if (l === "END:VTIMEZONE") inZone = false;
    else if (inZone && l.startsWith("TZID:")) zones.add(l.slice(5));
  }
  return zones;
}

export function analyze(text: string, first = Infinity): Finding[] {
  const raw = text.split(/\r?\n/);
  const lines = unfold(text);
  const zones = definedZones(lines);
  const longByEvent: boolean[] = [];
  let open = false;
  for (const r of raw) {
    if (r === "BEGIN:VEVENT") { open = true; longByEvent.push(false); }
    else if (r === "END:VEVENT") open = false;
    else if (open && new TextEncoder().encode(r).length > 75) longByEvent[longByEvent.length - 1] = true;
  }
  const out: Finding[] = [];
  let cur: string[] | null = null;
  for (const l of lines) {
    if (l === "BEGIN:VEVENT") cur = [];
    else if (l === "END:VEVENT" && cur) {
      if (out.length >= first) break;
      const tzids = [...new Set(cur.map((p) => /;TZID=([^:;]+)/.exec(p)?.[1]).filter((z): z is string => !!z))];
      const summary = cur.find((p) => p.startsWith("SUMMARY:"))?.slice(8) ?? "(no summary)";
      const missing = tzids.some((z) => !zones.has(z.replace(/^"|"$/g, "")));
      const longLine = longByEvent[out.length] ?? false;
      out.push({ event: out.length + 1, status: missing ? "WARN" : longLine ? "FIXABLE" : "OK", text: summary, tzids });
      cur = null;
    } else if (cur) cur.push(l);
  }
  return out;
}

export function run(argv: string[]): number {
  let json = false, quiet = false, stdin = false, first = Infinity;
  const paths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--no-output") quiet = true;
    else if (a === "--from-stdin") stdin = true;
    else if (a === "--first") {
      first = Number(argv[++i]);
      if (!Number.isInteger(first) || first < 1) { console.error("mikog: --first needs a positive integer"); return 2; }
    } else if (a.startsWith("--")) { console.error("mikog: unknown option " + a); return 2; }
    else paths.push(a);
  }
  if (!stdin && paths.length !== 1) { console.error("usage: mikog [--from-stdin] [--json] [--first N] [--no-output] FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : paths[0], "utf8"); }
  catch (e) { console.error("mikog: cannot read input: " + (e as Error).message); return 2; }
  const found = analyze(text, first);
  if (!quiet) {
    if (json) console.log(JSON.stringify(found.map((f) => ({ event: f.event, status: f.status, text: f.text.slice(0, 70), tzids: f.tzids }))));
    else for (const f of found) console.log(`[${f.status}] mikog event=${f.event} ${f.text.slice(0, 70)}${f.tzids.length ? " (tz " + f.tzids.join(",") + ")" : ""}`);
  }
  return found.some((f) => f.status !== "OK") ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`expected ${String(b)}, got ${String(a)}`); };
  const zone = "BEGIN:VTIMEZONE\r\nTZID:Europe/Oslo\r\nEND:VTIMEZONE\r\n";
  const ev = (s: string, dt: string) => `BEGIN:VEVENT\r\nSUMMARY:${s}\r\n${dt}\r\nEND:VEVENT\r\n`;
  const cal = (b: string) => `BEGIN:VCALENDAR\r\n${b}END:VCALENDAR\r\n`;
  eq(unfold("A:1\r\n 2\r\nB:3").join("|"), "A:12|B:3");
  eq([...definedZones(unfold(zone))].join(), "Europe/Oslo");
  eq(analyze(cal(zone + ev("a", "DTSTART;TZID=Europe/Oslo:20240101T100000")))[0].status, "OK");
  eq(analyze(cal(ev("b", "DTSTART;TZID=Europe/Oslo:20240101T100000")))[0].status, "WARN");
  eq(analyze(cal(ev("c", "DTSTART:20240101T100000Z")))[0].status, "OK");
  const long = "DESCRIPTION:" + "x".repeat(80);
  eq(analyze(cal(ev("d", long)))[0].status, "FIXABLE");
  eq(analyze(cal(ev("e", "DESCRIPTION:" + "x".repeat(60) + "\r\n " + "y".repeat(10))))[0].status, "OK");
  eq(analyze(cal(ev("f", "X:1") + ev("g", "X:2")), 1).length, 1);
  eq(run([]), 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exit(run(process.argv.slice(2)));
}
