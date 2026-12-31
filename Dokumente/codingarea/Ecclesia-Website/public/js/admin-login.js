// admin-login.js — gemeinsamer Login für die Admin-Unterseiten (Supabase-Konto aus kalender_admins)
// Die Seite braucht: #login, #login-form, #mail, #pw, #login-fehler, #panel, #logout
// und definiert window.onAdminReady = async function () { ... }
(function () {
    const $ = id => document.getElementById(id);
    $("login-form").addEventListener("submit", async e => {
        e.preventDefault();
        $("login-fehler").textContent = "Prüfe …";
        if (!sb) { $("login-fehler").textContent = "Keine Verbindung zu Supabase."; return; }
        const { data, error } = await sb.auth.signInWithPassword({ email: $("mail").value.trim(), password: $("pw").value });
        if (error) {
            const m = (error.message || "").toLowerCase();
            $("login-fehler").textContent = m.includes("invalid login") ? "E-Mail oder Passwort falsch." :
                m.includes("not confirmed") ? "Die E-Mail ist noch nicht bestätigt (Supabase: Authentication → Users → Confirm user)." : "Fehler: " + error.message;
            return;
        }
        await pruefe(data.user);
    });
    async function pruefe(user) {
        const { data } = await sb.from("kalender_admins").select("user_id").eq("user_id", user.id).maybeSingle();
        if (!data) {
            await sb.auth.signOut();
            $("login").style.display = "block"; $("panel").style.display = "none";
            $("login-fehler").innerHTML = "Dieses Konto ist noch nicht freigeschaltet. Führe in Supabase aus:<br><code>insert into kalender_admins (user_id) values ('" + esc(user.id) + "');</code>";
            return;
        }
        $("login").style.display = "none"; $("panel").style.display = "block";
        if (window.onAdminReady) await window.onAdminReady();
    }
    $("logout").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });
    // erst nach dem Laden der Seite starten, damit window.onAdminReady sicher definiert ist
    window.addEventListener("load", () => { if (sb) sb.auth.getSession().then(({ data }) => { if (data.session) pruefe(data.session.user); }); });
})();
