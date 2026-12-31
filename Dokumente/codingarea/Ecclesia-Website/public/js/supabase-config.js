// supabase-config.js — Verbindung zu Supabase (Ecclesia-Seite)
// Der publishable-Key ist öffentlich gedacht. Geschützt wird über die Regeln (RLS) in supabase/kalender.sql.
// NIEMALS den service_role-Key hier eintragen!
const SUPABASE_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co";
const SUPABASE_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";
const SITE = "gemeinde";

const sb = window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true }
    })
    : null;

// Text für HTML entschärfen
function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// Nur http(s)- oder relative Links zulassen (kein javascript:)
function sicherLink(u) {
    u = String(u || "").trim();
    return /^(https?:\/\/|[a-z0-9_\-./?=&#]+$)/i.test(u) ? u : "";
}
