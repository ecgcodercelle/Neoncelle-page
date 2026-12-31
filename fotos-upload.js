const T = new URLSearchParams(location.search).get("t") || "";
const app = document.getElementById("app");
const MAX_FILES = 5, MAX_BYTES = 50 * 1024 * 1024;
let client = store.get("mw_client"); if (!client) { client = uuid(); store.set("mw_client", client); }

const msg = (t, cls) => h("p", { class: "mw-msg " + (cls || "") }, t);
const locked = t => app.replaceChildren(h("h1", {}, "Nur per QR-Code"), msg(t || "Diese Seite erreichst du nur über den QR-Code. Scanne ihn bitte mit deiner Kamera."));

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
const kindOf = f => f.type.startsWith("video/") ? "video" : f.type.startsWith("image/") ? "image" : null;

// Fotos vor dem Upload verkleinern (spart Speicher und Zeit im Mobilfunknetz)
async function shrinkImage(file) {
    if (file.type === "image/gif" || file.size < 600 * 1024) return file;
    try {
        const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
        const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
        return blob && blob.size < file.size ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
    } catch { return file; }
}

function putFile(file, path, onProgress) {
    return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open("POST", `${MW.supabaseUrl}/storage/v1/object/${MW.bucket}/${path}`);
        const hd = authHeaders(); Object.keys(hd).forEach(k => x.setRequestHeader(k, hd[k]));
        x.setRequestHeader("Content-Type", file.type); x.setRequestHeader("x-upsert", "false");
        x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total);
        x.onload = () => (x.status < 300 ? resolve() : reject(new Error("Upload fehlgeschlagen (" + x.status + ")")));
        x.onerror = () => reject(new Error("Keine Verbindung"));
        x.send(file);
    });
}

function mainView(auto) {
  const name = h("input", { class: "mw-input", maxlength: "30", placeholder: "Dein Name (wird gezeigt)", value: store.get("mw_name"), autocomplete: "given-name", "aria-label": "Dein Name" });
  const caption = h("input", { class: "mw-input", maxlength: "140", placeholder: "Beschreibung (optional)", "aria-label": "Beschreibung" });
  const pick = h("input", { type: "file", accept: "image/*,video/*", multiple: true, class: "mw-file", id: "pick" });
  const list = h("div", { class: "mw-files" });
  const status = h("p", { class: "mw-msg" });
  const ok = h("input", { type: "checkbox", id: "einverstanden", style: "width:22px;height:22px;flex-shrink:0;margin:0" });
  const okZeile = h("label", { for: "einverstanden", style: "display:flex;gap:12px;align-items:flex-start;text-align:left;margin:16px 0;line-height:1.45" }, ok,
    h("span", {}, "Alle auf den Bildern sind einverstanden, dass sie hochgeladen und bei Neon gezeigt werden. Bei unter 16-Jährigen auch die Eltern. ", h("a", { href: "datenschutz.html", target: "_blank", style: "color:var(--accent-pink)" }, "Datenschutz")));
  const go = h("button", { class: "mw-btn", type: "button", disabled: true }, "Hochladen");
  let files = [];

  const draw = () => {
    list.replaceChildren(...files.map((f, i) => h("div", { class: "mw-file-row" },
      f.preview ? h(f.kind === "video" ? "video" : "img", { src: f.preview, muted: true, playsinline: true, preload: "metadata" }) : h("div", { class: "noart" }),
      h("div", { class: "info" }, h("div", { class: "t" }, f.kind === "video" ? "🎬 Video" : "📷 Foto", " · ", (f.file.size / 1048576).toFixed(1) + " MB"),
        f.error ? h("div", { class: "mw-err" }, f.error) : f.done ? h("div", { class: "mw-ok" }, "✓ hochgeladen") : h("div", { class: "mw-bar" }, h("div", { style: `width:${Math.round(f.progress * 100)}%` }))),
      !f.busy && !f.done ? h("button", { class: "x", "aria-label": "Entfernen", onclick: () => { files.splice(i, 1); draw(); } }, "×") : null)));
    go.disabled = !files.some(f => !f.done && !f.error);
  };

  pick.addEventListener("change", () => {
    for (const file of pick.files) {
      if (files.length >= MAX_FILES) { status.textContent = `Maximal ${MAX_FILES} Dateien auf einmal.`; status.className = "mw-msg err"; break; }
      const kind = kindOf(file);
      const f = { file, kind, progress: 0, preview: kind ? URL.createObjectURL(file) : null };
      if (!kind || !EXT[file.type]) f.error = "Dateityp nicht erlaubt (nur Foto/Video: JPG, PNG, WebP, GIF, MP4, MOV, WebM)";
      else if (kind === "video" && file.size > MAX_BYTES) f.error = "Video zu groß (max. 50 MB). Kürze es oder wähle ein kleineres.";
      files.push(f);
    }
    pick.value = ""; draw();
  });

  go.addEventListener("click", async () => {
    const nm = name.value.trim();
    status.className = "mw-msg"; status.textContent = "";
    if (!nm) { status.textContent = "Bitte gib deinen Namen an."; status.className = "mw-msg err"; name.focus(); return; }
    if (!ok.checked) { status.textContent = "Bitte bestätige, dass alle auf den Bildern einverstanden sind."; status.className = "mw-msg err"; ok.focus(); return; }
    store.set("mw_name", nm); go.disabled = true; pick.disabled = true;
    let okCount = 0, pending = false;
    for (const f of files.filter(x => !x.done && !x.error)) {
      f.busy = true; draw();
      try {
        let up = f.kind === "image" ? await shrinkImage(f.file) : f.file;
        const ext = EXT[up.type] || EXT[f.file.type], path = `${MW.prefix}${uuid()}.${ext}`;
        await putFile(up, path, p => { f.progress = p; draw(); });
        const r = await rpc("mw_submit", { p_token: T, p_client: client, p_name: nm, p_caption: caption.value, p_kind: f.kind, p_path: path });
        if (!r.ok) throw new Error(r.error || "Abgelehnt");
        f.done = true; okCount++; if (r.status === "pending") pending = true;
      } catch (e) { f.error = e.message; }
      f.busy = false; draw();
    }
    pick.disabled = false;
    if (okCount) { status.className = "mw-msg ok"; status.textContent = pending ? "Danke! Dein Upload wird kurz geprüft und erscheint dann auf der Wand. 🎉" : "Danke! Dein Upload erscheint gleich auf der Wand. 🎉"; files = files.filter(f => !f.done); if (!files.length) { caption.value = ""; ok.checked = false; } draw(); }
  });

  app.replaceChildren(
    h("h1", {}, "Zeig uns deine Bilder & Videos"),
    h("p", { class: "hint" }, "Dein Name und die Beschreibung werden zusammen mit dem Bild gezeigt."),
    name, caption,
    h("label", { class: "mw-drop", for: "pick" }, h("span", { class: "big" }, "＋"), "Fotos oder Videos auswählen", h("small", {}, `bis zu ${MAX_FILES} Dateien · Videos max. 50 MB`)), pick,
    list, okZeile, go, status);
  draw();
}

(async () => {
  if (!T) return locked();
  let s; try { s = await rpc("mw_state", { p_token: T }); } catch { return locked("Keine Verbindung zum Server."); }
  if (!s.valid) return locked("Dieser Link ist nicht (mehr) gültig. Scanne bitte den QR-Code erneut.");
  if (!s.open) return app.replaceChildren(h("h1", {}, "Gerade geschlossen"), msg("Uploads sind im Moment nicht möglich. Schau später nochmal vorbei!"));
  MW.bucket = s.bucket; MW.prefix = s.prefix;
  mainView();
})();
