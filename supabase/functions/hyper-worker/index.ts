// @ts-nocheck
// =============================================
// NEON CELLE — Supabase Edge Function "hyper-worker"
// Macht zwei Sachen unter einer Adresse:
//   …/hyper-worker/neon.ics  = Kalender-Abo der Website
//   …/hyper-worker           = Benachrichtigungen der Handy-App
// Immer den GANZEN Inhalt dieser Datei einfügen, sonst fällt eins von beiden aus.
// Einrichten: supabase/ANLEITUNG-HYPER-WORKER.md
// Es sind keine Passwörter einzutragen: Supabase gibt der Funktion ihren Zugang selbst.
// =============================================
const SITE = "neon";
const APP = "https://neon.ecg-celle.de/handy/";
const MAX_ABOS = 3000;
const RUHE_BIS = 9, RUHE_AB = 21; // nur zwischen 9 und 21 Uhr verschicken
const ERINNERN_AB = 17;           // Erinnerung am Tag davor ab 17 Uhr
const WARTEN_MINUTEN = 10;        // neue Termine erst nach 10 Minuten melden, falls man sich vertippt hat

const URL_DB = Deno.env.get("SUPABASE_URL") + "/rest/v1/";
function geheim() {
  try {
    const neu = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"))[0];
    if (neu) return neu;
  } catch { /* älteres Projekt */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
async function db(pfad, { method = "GET", body, prefer } = {}) {
  const k = geheim();
  const r = await fetch(URL_DB + pfad, {
    method,
    headers: {
      apikey: k, "Content-Type": "application/json",
      ...(k.startsWith("ey") ? { Authorization: `Bearer ${k}` } : {}),
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Datenbank ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text();
  return t ? JSON.parse(t) : [];
}

// ---------- Web-Push (RFC 8291 Verschlüsselung, RFC 8292 Absender) ----------
const enc = new TextEncoder();
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const zusammen = (...teile) => {
  const a = new Uint8Array(teile.reduce((n, t) => n + t.length, 0));
  let i = 0;
  for (const t of teile) { a.set(t, i); i += t.length; }
  return a;
};
async function hkdf(salz, ikm, info, laenge) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salz, info }, k, laenge * 8));
}
async function verschluessle(text, abo) {
  const handy = unb64(abo.p256dh), auth = unb64(abo.auth);
  const paar = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const wir = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
  const handyKey = await crypto.subtle.importKey("raw", handy, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const geteilt = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: handyKey }, paar.privateKey, 256));
  const ikm = await hkdf(auth, geteilt, zusammen(enc.encode("WebPush: info\0"), handy, wir), 32);
  const salz = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salz, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salz, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const inhalt = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, zusammen(enc.encode(text), new Uint8Array([2]))));
  return zusammen(salz, new Uint8Array([0, 0, 16, 0, 65]), wir, inhalt);
}
async function schluessel() {
  let [s] = await db("push_schluessel?id=eq.1");
  if (!s) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
    await db("push_schluessel?on_conflict=id", {
      method: "POST", prefer: "resolution=ignore-duplicates",
      body: { id: 1, oeffentlich: b64(await crypto.subtle.exportKey("raw", p.publicKey)), privat: await crypto.subtle.exportKey("jwk", p.privateKey) },
    });
    [s] = await db("push_schluessel?id=eq.1"); // falls zwei Aufrufe gleichzeitig kamen, gilt der erste
  }
  return s;
}
async function ausweis(s, endpoint) {
  const teil = (o) => b64(enc.encode(JSON.stringify(o)));
  const kopf = teil({ typ: "JWT", alg: "ES256" }) + "." +
    teil({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP });
  const k = await crypto.subtle.importKey("jwk", s.privat, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const u = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, enc.encode(kopf));
  return `vapid t=${kopf}.${b64(u)}, k=${s.oeffentlich}`;
}
// Nur an echte Push-Dienste senden, sonst könnte man die Funktion auf fremde Server schicken
function erlaubt(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}
async function sende(s, abo, nachricht) {
  if (!erlaubt(abo.endpoint)) return false;
  try {
    const r = await fetch(abo.endpoint, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: await ausweis(s, abo.endpoint), "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "normal",
      },
      body: await verschluessle(JSON.stringify(nachricht), abo),
    });
    await r.body?.cancel();
    if (r.status === 404 || r.status === 410) { // App gelöscht oder abgeschaltet
      await db(`push_abos?endpoint=eq.${encodeURIComponent(abo.endpoint)}`, { method: "DELETE" });
    }
    if (!r.ok) console.warn("Push abgelehnt", r.status, new URL(abo.endpoint).hostname);
    return r.ok;
  } catch (e) { console.warn("Push fehlgeschlagen", String(e)); return false; }
}

// ---------- Termine prüfen ----------
const berlin = (d) => new Date(d).toLocaleString("sv-SE", { timeZone: "Europe/Berlin" }); // "2026-12-31 18:05:00"
const naechsterTag = (tag) => { const d = new Date(tag + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const kurz = (s, n) => { s = String(s || "").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const uhr = (z) => { z = String(z || "").trim(); return z ? (/uhr/i.test(z) ? z : z + " Uhr") : ""; };
const tagText = (tag) => new Date(tag + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

async function pruefen(jetzt = Date.now()) {
  const [heute, zeit] = berlin(jetzt).split(" "), stunde = Number(zeit.slice(0, 2));
  if (stunde < RUHE_BIS || stunde >= RUHE_AB) return { ruhe: true };
  const morgen = naechsterTag(heute);
  const termine = await db(`events?site=eq.${SITE}&select=id,titel,datum,uhrzeit,erstellt_am&datum=gte.${heute}&order=datum`);
  if (!termine.length) return { gesendet: 0 };
  const schon = new Set((await db("push_gesendet?select=event_id,art&limit=10000")).map((g) => g.event_id + "|" + g.art));
  // Eintragen heißt reservieren: Nur wer die Zeile wirklich anlegt, darf senden
  const nimm = async (id, art) => !schon.has(id + "|" + art) && (await db("push_gesendet?on_conflict=event_id,art", {
    method: "POST", prefer: "resolution=ignore-duplicates,return=representation", body: { event_id: String(id), art },
  })).length > 0;

  const post = [];
  for (const t of termine) {
    const tag = String(t.datum).slice(0, 10), wann = [tagText(tag), uhr(t.uhrzeit)].filter(Boolean).join(", ");
    const ruhtNoch = jetzt - new Date(t.erstellt_am || 0).getTime() < WARTEN_MINUTEN * 60000;
    if (!ruhtNoch && await nimm(t.id, "neu")) {
      post.push({ titel: "Neues Event: " + kurz(t.titel, 60), text: wann, marke: "neu-" + t.id });
      if (tag === morgen && stunde >= ERINNERN_AB) await nimm(t.id, "erinnerung"); // nicht zweimal hintereinander
    } else if (tag === morgen && stunde >= ERINNERN_AB && await nimm(t.id, "erinnerung")) {
      post.push({ titel: "Morgen: " + kurz(t.titel, 60), text: uhr(t.uhrzeit) || "Wir freuen uns auf dich.", marke: "morgen-" + t.id });
    }
  }
  if (!post.length) return { gesendet: 0 };
  // Viele neue Termine auf einmal: eine Nachricht statt zehn
  const neue = post.filter((p) => p.marke.startsWith("neu-"));
  const raus = neue.length > 2
    ? [{ titel: `${neue.length} neue Events`, text: "Schau in den Kalender.", marke: "neu" }, ...post.filter((p) => !neue.includes(p))]
    : post;
  const abos = await db(`push_abos?site=eq.${SITE}&limit=${MAX_ABOS}`), s = await schluessel();
  let ok = 0;
  for (const nachricht of raus) {
    for (let i = 0; i < abos.length; i += 40) {
      ok += (await Promise.all(abos.slice(i, i + 40).map((a) => sende(s, a, nachricht)))).filter(Boolean).length;
    }
  }
  return { gesendet: ok };
}

// ---------- Kalender-Abo ----------
const KALENDER_DB = "https://txtljmujxkhwbrxusgsi.supabase.co";
const OEFFENTLICHER_SCHLUESSEL = "sb_publishable_z_ZeLQw0B_PBu84VyztJBQ_C3krMgJw"; // öffentlicher Schlüssel, wie in config.js
const DAUER_STUNDEN = 2; // Termine haben keine Endzeit

const zwei = (n) => String(n).padStart(2, "0");

// "2026-08-02T08:00:00" -> "2026-08-02"
function leseTag(wert) {
  const m = String(wert || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const tag = `${m[1]}-${zwei(m[2])}-${zwei(m[3])}`;
  const d = new Date(tag + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().startsWith(tag) ? tag : null;
}

// "18:30", "18.30 Uhr", "19" -> "18:30" / "19:00"
function leseZeit(wert) {
  const m = String(wert || "").trim().match(/^(\d{1,2})(?:[:.](\d{2}))?(?:\s*uhr)?$/i);
  if (!m || Number(m[1]) > 23 || Number(m[2] || 0) > 59) return null;
  return `${zwei(m[1])}:${m[2] || "00"}`;
}

const icsText = (s) => String(s || "")
  .replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");

// Zeilen dürfen höchstens 75 Bytes lang sein
function falte(zeile) {
  const laenge = (s) => new TextEncoder().encode(s).length;
  const teile = [];
  let teil = "";
  for (const zeichen of zeile) {
    if (laenge(teil + zeichen) > 74) { teile.push(teil); teil = ""; }
    teil += zeichen;
  }
  teile.push(teil);
  return teile.join("\r\n ");
}

const kompakt = (d) => d.toISOString().slice(0, 19).replace(/[-:]/g, "");
function verschiebe(tag, zeit, tage, stunden) {
  const d = new Date(`${tag}T${zeit}:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  d.setUTCHours(d.getUTCHours() + stunden);
  return kompakt(d);
}

function baueKalender(termine) {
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
        `DTEND;VALUE=DATE:${verschiebe(mehrtaegig ? ende : tag, "00:00", 1, 0).slice(0, 8)}`,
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

async function kalenderAntwort() {
  try {
    const res = await fetch(`${KALENDER_DB}/rest/v1/events?select=*&site=eq.${SITE}&order=datum`, {
      headers: { apikey: OEFFENTLICHER_SCHLUESSEL },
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
}

// ---------- Anfragen ----------
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const antwort = (daten, status = 200) => new Response(JSON.stringify(daten), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (new URL(req.url).pathname.endsWith(".ics")) return kalenderAntwort();
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method === "GET") return antwort({ schluessel: (await schluessel()).oeffentlich });
    const a = await req.json().catch(() => ({}));
    if (a.aktion === "pruefen") return antwort(await pruefen());
    const { endpoint, keys } = a.abo || {};
    if (typeof endpoint !== "string" || endpoint.length > 1000 || !erlaubt(endpoint)) return antwort({ fehler: "Ungültige Anmeldung" }, 400);
    if (a.aktion === "aus") {
      await db(`push_abos?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: "DELETE" });
      return antwort({ ok: true });
    }
    if (a.aktion === "an") {
      const abo = { endpoint, p256dh: String(keys?.p256dh || ""), auth: String(keys?.auth || "") };
      try { if (unb64(abo.p256dh).length !== 65 || unb64(abo.auth).length !== 16) throw 0; } catch { return antwort({ fehler: "Ungültige Anmeldung" }, 400); }
      const viele = await db(`push_abos?select=endpoint&limit=${MAX_ABOS}`);
      if (viele.length >= MAX_ABOS && !viele.some((v) => v.endpoint === endpoint)) return antwort({ fehler: "Gerade sind zu viele Handys angemeldet" }, 429);
      // Erst testen, dann speichern: So landen keine kaputten Adressen in der Liste
      if (!await sende(await schluessel(), abo, { titel: "Benachrichtigungen sind an", text: "Du bekommst Bescheid, wenn es neue Events gibt.", marke: "willkommen" })) {
        return antwort({ fehler: "Der Push-Dienst hat abgelehnt" }, 502);
      }
      await db("push_abos?on_conflict=endpoint", { method: "POST", prefer: "resolution=merge-duplicates", body: { ...abo, site: SITE } });
      return antwort({ ok: true });
    }
    return antwort({ fehler: "Unbekannte Aktion" }, 400);
  } catch (e) {
    console.error(e);
    return antwort({ fehler: "Gerade nicht verfügbar" }, 503);
  }
});
