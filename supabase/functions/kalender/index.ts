// =============================================
// NEON CELLE — Kalender-Abo (Supabase Edge Function "kalender")
// Liefert alle Termine aus der Tabelle "events" als Kalender-Datei.
// Einrichten: siehe supabase/KALENDER-ANLEITUNG.md
// =============================================
const SUPABASE_URL = "https://txtljmujxkhwbrxusgsi.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_z_ZeLQw0B_PBu84VyztJBQ_C3krMgJw"; // öffentlicher Schlüssel, wie in config.js
const SITE = "neon";
const DAUER_STUNDEN = 2; // Termine haben keine Endzeit

const zwei = (n: string | number) => String(n).padStart(2, "0");

// "2026-08-02T08:00:00" -> "2026-08-02"
function leseTag(wert: unknown): string | null {
  const m = String(wert || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const tag = `${m[1]}-${zwei(m[2])}-${zwei(m[3])}`;
  const d = new Date(tag + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().startsWith(tag) ? tag : null;
}

// "18:30", "18.30 Uhr", "19" -> "18:30" / "19:00"
function leseZeit(wert: unknown): string | null {
  const m = String(wert || "").trim().match(/^(\d{1,2})(?:[:.](\d{2}))?(?:\s*uhr)?$/i);
  if (!m || Number(m[1]) > 23 || Number(m[2] || 0) > 59) return null;
  return `${zwei(m[1])}:${m[2] || "00"}`;
}

const icsText = (s: unknown) => String(s || "")
  .replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");

// Zeilen dürfen höchstens 75 Bytes lang sein
function falte(zeile: string): string {
  const laenge = (s: string) => new TextEncoder().encode(s).length;
  const teile: string[] = [];
  let teil = "";
  for (const zeichen of zeile) {
    if (laenge(teil + zeichen) > 74) { teile.push(teil); teil = ""; }
    teil += zeichen;
  }
  teile.push(teil);
  return teile.join("\r\n ");
}

const kompakt = (d: Date) => d.toISOString().slice(0, 19).replace(/[-:]/g, "");
function verschiebe(tag: string, zeit: string, tage: number, stunden: number): string {
  const d = new Date(`${tag}T${zeit}:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  d.setUTCHours(d.getUTCHours() + stunden);
  return kompakt(d);
}

// deno-lint-ignore no-explicit-any
function baueKalender(termine: any[]): string {
  const z = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Neon Celle//Life-Plan//DE",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "NAME:Neon Celle", "X-WR-CALNAME:Neon Celle", "X-WR-TIMEZONE:Europe/Berlin",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
    "BEGIN:VTIMEZONE", "TZID:Europe/Berlin",
    "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST",
    "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
    "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET",
    "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const t of termine) {
    const tag = leseTag(t.datum);
    if (!tag) continue;
    const zeit = leseZeit(t.uhrzeit);
    const ende = leseTag(t.end_datum);
    const mehrtaegig = ende !== null && ende > tag;
    const link = /^https?:\/\/[^\s"<>]+$/i.test(t.link || "") ? t.link : "";
    const beschreibung = [
      t.beschreibung,
      !zeit && t.uhrzeit ? `Uhrzeit: ${t.uhrzeit}` : "",
      mehrtaegig && zeit ? `Beginn: ${zeit} Uhr` : "",
      link ? `Anmeldung: ${link}` : "",
    ].filter(Boolean).join("\n");

    z.push("BEGIN:VEVENT", `UID:event-${t.id}@neon-celle`, `DTSTAMP:${kompakt(new Date(t.erstellt_am || 0))}Z`);
    if (zeit && !mehrtaegig) {
      z.push(`DTSTART;TZID=Europe/Berlin:${verschiebe(tag, zeit, 0, 0)}`,
        `DTEND;TZID=Europe/Berlin:${verschiebe(tag, zeit, 0, DAUER_STUNDEN)}`);
    } else {
      // Ganztägig; das Ende ist im Kalender-Format der Tag danach
      z.push(`DTSTART;VALUE=DATE:${verschiebe(tag, "00:00", 0, 0).slice(0, 8)}`,
        `DTEND;VALUE=DATE:${verschiebe(mehrtaegig ? ende! : tag, "00:00", 1, 0).slice(0, 8)}`,
        "TRANSP:TRANSPARENT");
    }
    z.push(`SUMMARY:${icsText(t.titel)}`);
    if (beschreibung) z.push(`DESCRIPTION:${icsText(beschreibung)}`);
    if (link) z.push(`URL:${link}`);
    z.push("END:VEVENT");
  }
  z.push("END:VCALENDAR");
  return z.map(falte).join("\r\n") + "\r\n";
}

Deno.serve(async () => {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/events?select=*&site=eq.${SITE}&order=datum`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) throw new Error(`Datenbank antwortet mit ${res.status}`);
    return new Response(baueKalender(await res.json()), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="neon-celle.ics"',
        "Cache-Control": "public, max-age=300",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (e) {
    // Fehlercode statt leerem Kalender, sonst würden Abonnenten alle Termine verlieren
    console.error(e);
    return new Response("Kalender gerade nicht verfügbar", { status: 503 });
  }
});
