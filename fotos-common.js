// Gemeinsame Helfer für Upload-Seite, Admin-Seite und OBS-Wand
function authHeaders() {
    const hd = { apikey: MW.anonKey };
    if (MW.anonKey.startsWith("eyJ")) hd.Authorization = "Bearer " + MW.anonKey; // klassischer JWT-Key
    return hd;
}
async function rpc(name, args) {
    const res = await fetch(`${MW.supabaseUrl}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(args || {}) });
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    return res.json();
}
const fileUrl = path => `${MW.supabaseUrl}/storage/v1/object/public/${MW.bucket}/${path}`;

function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
        if (v === false || v == null) return;
        if (k === "class") el.className = v;
        else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : v);
    });
    kids.flat().forEach(k => { if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k)); });
    return el;
}
function qrSvg(text) {
    const qr = qrcode(0, "M"); qr.addData(text); qr.make();
    const wrap = document.createElement("div");
    wrap.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    const svg = wrap.firstElementChild; svg.style.width = "100%"; svg.style.height = "auto"; svg.style.display = "block";
    return svg;
}
const baseUrl = () => new URL("./", location.href).href;  // Ordner, in dem diese Seiten liegen
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }));
const store = {
    get(k) { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
