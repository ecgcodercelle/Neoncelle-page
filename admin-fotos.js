// Foto-Verwaltung im normalen Admin (Login und Rechte kommen von admin-auth.js, Recht: "fotos")
const app = document.getElementById("app");
let tab = "pending", state = null, timer = null, working = false;
const backupStatus = h("p", { class: "mw-msg" });   // bleibt beim Neuzeichnen erhalten
const busy = () => working || (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName));

// Aufruf einer Datenbankfunktion mit der Sitzung des angemeldeten Admins
async function call(fn, args) {
  const r = await sb.rpc(fn, args || {});
  if (r.error) return { ok: false, error: r.error.message };
  return r.data;
}
async function refresh() {
  const r = await call("mw_admin_data");
  if (!r.ok) {
    app.replaceChildren(h("p", { class: "mw-msg err" }, r.error === "auth"
      ? "Kein Zugriff: Dieses Konto hat das Recht „Fotos“ nicht. Unter Konten & Rechte freischalten."
      : "Fehler: " + r.error + " (Wurde supabase/fotos.sql ausgeführt?)"));
    clearInterval(timer); return;
  }
  MW.bucket = r.settings.bucket; state = r; render();
}
function start() { refresh(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden && !busy()) refresh(); }, 4000); }
document.addEventListener("admin-angemeldet", start);
const act = (fn, args) => async () => { await call(fn, args); refresh(); };

function thumb(m) {
  const url = fileUrl(m.path);
  return m.kind === "video"
    ? h("video", { src: url, controls: true, preload: "metadata", playsinline: true, muted: true })
    : h("a", { href: url, target: "_blank", rel: "noopener" }, h("img", { src: url, alt: "", loading: "lazy" }));
}
function card(m) {
  const t = new Date(m.created_at).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const live = state.settings.current_id === m.id;
  return h("div", { class: "mw-card " + m.status + (live ? " live" : "") },
    live ? h("div", { class: "mw-live" }, "● LÄUFT AUF DER WAND") : null,
    h("div", { class: "media" }, thumb(m)),
    h("div", { class: "meta" }, h("b", {}, m.name), h("span", {}, " · " + t), m.caption ? h("div", { class: "cap" }, m.caption) : null),
    h("div", { class: "mw-actions" },
      m.status !== "approved" ? h("button", { class: "btn-edit", onclick: act("mw_admin_status", { p_id: m.id, p_status: "approved" }) }, "Freigeben") : null,
      !live && m.status !== "rejected" ? h("button", { class: "btn-edit show", onclick: act("mw_admin_show", { p_id: m.id }) }, m.status === "pending" ? "Freigeben & zeigen" : "Jetzt zeigen") : null,
      m.status !== "rejected" ? h("button", { class: "btn-delete", onclick: act("mw_admin_status", { p_id: m.id, p_status: "rejected" }) }, m.status === "approved" ? "Ausblenden" : "Ablehnen") : null));
}
const grid = (list, empty) => list.length ? h("div", { class: "mw-grid" }, list.map(card)) : h("p", { class: "mw-msg" }, empty);

// ---------- Balken: wie voll ist der Speicher? ----------
const fmt = b => b >= 1073741824 ? (b / 1073741824).toFixed(2).replace(".", ",") + " GB" : (b / 1048576).toFixed(b >= 10485760 ? 0 : 1).replace(".", ",") + " MB";
function usageBar() {
  const u = state.usage || { total: 0, fotos: 0, files: 0, limit_mb: 1024 }, limit = u.limit_mb * 1048576;
  const pct = Math.min(100, Math.round((u.total / limit) * 1000) / 10), cls = pct >= 90 ? "voll" : pct >= 70 ? "bald" : "ok";
  return h("div", { class: "mw-usage" },
    h("div", { class: "row" }, h("b", {}, "Speicher"), h("span", {}, `${fmt(u.total)} von ${fmt(limit)} belegt (${String(pct).replace(".", ",")} %)`)),
    h("div", { class: "mw-meter " + cls, role: "progressbar", "aria-valuenow": Math.round(pct), "aria-valuemin": "0", "aria-valuemax": "100" }, h("div", { style: `width:${pct}%` })),
    h("small", {}, `Davon Fotos & Videos: ${fmt(u.fotos)} (${u.files} Dateien)` + (pct >= 90 ? " · Bald voll! Sichern und aufräumen." : "")));
}

// ---------- Was läuft gerade auf der Wand? ----------
function livePanel() {
  const cur = state.media.find(m => m.id === state.settings.current_id), manual = state.settings.mode !== "loop";
  const modeBtn = (val, label) => h("button", { class: state.settings.mode === val ? "on" : "", onclick: act("mw_admin_mode", { p_mode: val }) }, label);
  return h("div", { class: "mw-box mw-livepanel" },
    h("div", { class: "mw-liveinfo" },
      h("div", { class: "mw-livethumb" }, cur ? (cur.kind === "video" ? h("video", { src: fileUrl(cur.path), muted: true, preload: "metadata" }) : h("img", { src: fileUrl(cur.path), alt: "" })) : h("span", {}, "leer")),
      h("div", {}, h("h2", {}, "Jetzt auf der Wand"),
        manual ? (cur ? h("p", {}, h("b", {}, cur.name), cur.caption ? " · " + cur.caption : "") : h("p", { class: "hint" }, "Nichts. Wähle unten mit „Jetzt zeigen“ aus."))
               : h("p", { class: "hint" }, "Schleifen-Modus: alle freigegebenen Beiträge laufen nacheinander."),
        manual && cur ? h("button", { class: "btn-delete", onclick: act("mw_admin_clear") }, "Wand leeren") : null)),
    h("div", { class: "mw-modes" }, h("span", { class: "hint" }, "Modus:"), modeBtn("manual", "Manuell (nur was ich wähle)"), modeBtn("loop", "Schleife (alles der Reihe nach)")));
}

function sw(label, hint, on, fn) {
  return h("label", { class: "mw-switch" }, h("input", { type: "checkbox", checked: on || null, onchange: async e => { await fn(e.target.checked); refresh(); } }),
    h("span", {}, h("b", {}, label), h("small", {}, hint)));
}
function copyBtn(text) {
  const b = h("button", { class: "btn-edit" }, "Kopieren");
  b.onclick = async () => { try { await navigator.clipboard.writeText(text); b.textContent = "Kopiert ✓"; setTimeout(() => (b.textContent = "Kopieren"), 1500); } catch { prompt("Link kopieren:", text); } };
  return b;
}

// ---------- Sichern (ZIP) & Aufräumen ----------
const safeName = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "Unbekannt";
async function downloadZip(setStatus) {
  const r = await call("mw_admin_export");
  if (!r.ok) throw new Error("Export fehlgeschlagen");
  if (!r.items.length) throw new Error("Es gibt noch nichts Freigegebenes zum Sichern.");
  const zip = new JSZip(), count = {}, lines = [];
  for (let i = 0; i < r.items.length; i++) {
    const m = r.items[i]; setStatus(`Lade Datei ${i + 1} von ${r.items.length} …`);
    const res = await fetch(fileUrl(m.path)); if (!res.ok) throw new Error("Datei fehlt im Speicher: " + m.path);
    const n = safeName(m.name); count[n] = (count[n] || 0) + 1;
    const fname = `${n}_${String(count[n]).padStart(2, "0")}.${m.path.split(".").pop()}`;
    zip.file(fname, await res.blob());
    lines.push(`${fname}\t${m.name}\t${new Date(m.created_at).toLocaleString("de-DE")}\t${m.caption || ""}`);
  }
  zip.file("Uebersicht.txt", "Datei\tVon\tZeit\tBeschreibung\n" + lines.join("\n"));
  setStatus("ZIP wird erstellt …");
  const blob = await zip.generateAsync({ type: "blob", compression: "STORE" }, meta => setStatus(`ZIP wird erstellt … ${Math.round(meta.percent)} %`));
  const a = h("a", { href: URL.createObjectURL(blob), download: `NEON-Fotos-${new Date().toISOString().slice(0, 10)}.zip` });
  document.body.append(a); a.click(); a.remove();
  return r.items.length;
}
async function deleteFiles(paths, setStatus) {
  let failed = 0;
  for (let i = 0; i < paths.length; i += 50) {
    const chunk = paths.slice(i, i + 50); setStatus(`Lösche Dateien … ${Math.min(i + 50, paths.length)} / ${paths.length}`);
    const r = await sb.storage.from(MW.bucket).remove(chunk);
    if (r.error) throw new Error("Löschen im Speicher fehlgeschlagen: " + r.error.message);
    // Supabase meldet bei fehlender Berechtigung keinen Fehler, sondern liefert nur die wirklich gelöschten Dateien zurück
    const removed = (r.data || []).map(o => o.name);
    if (removed.length) await call("mw_admin_trash_done", { p_paths: removed });
    failed += chunk.length - removed.length;
  }
  if (failed) throw new Error(`${failed} Datei(en) konnten nicht gelöscht werden (fehlt die Storage-Berechtigung? siehe ANLEITUNG-FOTOS.md).`);
}
function backupBox() {
  const status = backupStatus, trash = state.trash || [];
  const run = async fn => { working = true; try { await fn(); } catch (e) { status.textContent = e.message; status.className = "mw-msg err"; } working = false; };
  const zipBtn = h("button", { class: "btn-edit", onclick: () => run(async () => { status.className = "mw-msg"; const n = await downloadZip(t => (status.textContent = t)); status.textContent = `✓ ZIP mit ${n} Dateien heruntergeladen.`; status.className = "mw-msg ok"; }) }, "Alles als ZIP herunterladen");
  const cleanBtn = h("button", { class: "btn-delete", onclick: () => run(async () => {
    if (!confirm("Hast du das ZIP gesichert?\n\nJetzt werden alle freigegebenen und abgelehnten Beiträge UNWIDERRUFLICH gelöscht (auch aus dem Speicher). Noch ungeprüfte bleiben.")) return;
    const r = await call("mw_admin_cleanup"); if (!r.ok) throw new Error("Aufräumen fehlgeschlagen");
    await deleteFiles(r.paths, t => (status.textContent = t)); status.textContent = "✓ Aufgeräumt. Speicher ist wieder frei."; status.className = "mw-msg ok"; refresh();
  }) }, "Aufräumen (alles löschen)");
  const retry = trash.length ? h("button", { class: "btn-edit", onclick: () => run(async () => { await deleteFiles(trash, t => (status.textContent = t)); status.textContent = "✓ Fertig."; status.className = "mw-msg ok"; refresh(); }) }, `Löschen wiederholen (${trash.length} Dateien übrig)`) : null;
  return h("section", { class: "mw-box" }, h("h2", {}, "Sichern & Aufräumen"),
    h("p", { class: "hint" }, "1. Alles Freigegebene als ZIP auf deinen Rechner laden (mit Namen der Uploader). 2. Danach aufräumen, damit der Speicher wieder frei ist."),
    h("div", { class: "mw-row wrap" }, zipBtn, cleanBtn, retry), status);
}

function settingsTab() {
  const s = state.settings, base = baseUrl();
  const upUrl = `${base}fotos-upload.html?t=${s.token}`, wallUrl = `${base}fotos-wand.html?k=${s.wall_key}`;
  const confirmDo = (text, fn) => async () => { if (confirm(text)) { await fn(); refresh(); } };
  return [
    h("section", { class: "mw-box" }, h("h2", {}, "QR-Code zum Hochladen"), h("div", { class: "mw-qr" }, qrSvg(upUrl)), h("p", { class: "mw-url" }, upUrl),
      h("div", { class: "mw-row" }, copyBtn(upUrl), h("button", { class: "btn-edit", onclick: () => window.print() }, "Drucken"))),
    h("section", { class: "mw-box" }, h("h2", {}, "Einstellungen"),
      sw("Uploads erlauben", "Aus = Seite zeigt „geschlossen“", s.open, v => call("mw_admin_settings", { p_open: v, p_auto_approve: null })),
      sw("Alles sofort zeigen (ohne Prüfung)", "Nicht empfohlen – dann erscheint alles direkt auf der Wand", s.auto_approve, v => call("mw_admin_settings", { p_open: null, p_auto_approve: v }))),
    h("section", { class: "mw-box" }, h("h2", {}, "Anzeige für OBS"), h("p", { class: "mw-url" }, wallUrl), h("div", { class: "mw-row" }, copyBtn(wallUrl)),
      h("p", { class: "hint" }, "In OBS als Browser-Quelle einfügen (z. B. 1920 × 1080). Optionen hinten anhängen:"), h("p", { class: "hint code" }, "&fit=cover  &sound=1  &qr=1  &bg=black   (nur Schleife: &sec=10  &maxvideo=60)")),
    backupBox(),
    h("section", { class: "mw-box" }, h("h2", {}, "Sicherheit"),
      h("div", { class: "mw-row wrap" },
        h("button", { class: "btn-edit", onclick: confirmDo("QR-Code erneuern? Der alte QR-Code funktioniert dann nicht mehr.", () => call("mw_admin_regen", { p_what: "token" })) }, "Upload-QR erneuern"),
        h("button", { class: "btn-edit", onclick: confirmDo("Anzeige-Link erneuern? Du musst ihn dann in OBS neu eintragen.", () => call("mw_admin_regen", { p_what: "wall" })) }, "Anzeige-Link erneuern"))),
  ];
}

function render() {
  if (!state) return;
  const m = state.media, pend = m.filter(x => x.status === "pending"), appr = m.filter(x => x.status === "approved"), rej = m.filter(x => x.status === "rejected");
  const tabs = [["pending", `Prüfen${pend.length ? " (" + pend.length + ")" : ""}`], ["approved", "Freigegeben"], ["rejected", "Abgelehnt"], ["settings", "QR & Einstellungen"]];
  const body = tab === "pending" ? [grid(pend, "Nichts zu prüfen. Neue Uploads erscheinen hier automatisch.")]
    : tab === "approved" ? [grid(appr, "Noch nichts freigegeben.")] : tab === "rejected" ? [grid(rej, "Nichts abgelehnt.")] : settingsTab();
  app.replaceChildren(
    usageBar(), livePanel(),
    h("nav", { class: "mw-tabs" }, tabs.map(([k, l]) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; render(); } }, l))),
    ...body);
}
