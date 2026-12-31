document.addEventListener("DOMContentLoaded", () => {
    let currentVerseId = ""; 

    function getCurrentDayOfCycle() {
        const now = new Date();
        // UTC-Rechnung, damit die Sommerzeit den Tag nicht verschiebt
        const diff = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0);
        const oneDay = 1000 * 60 * 60 * 24;
        const dayOfYear = Math.floor(diff / oneDay);
        
        const yearCycle = now.getFullYear() % 3; 
        return (yearCycle * 365) + dayOfYear;
    }

    const currentDay = getCurrentDayOfCycle();

    // Verse aus Supabase (Tabelle bibelverse); Fallback: alte bibelverse.json
    async function versListe() {
        try {
            if (typeof sb !== 'undefined' && sb) {
                const { data, error } = await sb.from('bibelverse').select('tag,vers,stelle').eq('site', SITE).order('tag');
                if (!error && data && data.length) return data.map(v => ({ day: v.tag, verse: v.vers, reference: v.stelle }));
            }
        } catch (e) { /* weiter mit Fallback */ }
        const r = await fetch('bibelverse.json');
        if (!r.ok) throw new Error('Bibelverse konnten nicht geladen werden.');
        return r.json();
    }

    versListe()
        .then(data => {
            let todaysVerse = data.find(item => parseInt(item.day) === currentDay);
            
            if (!todaysVerse) {
                todaysVerse = data[currentDay % data.length];
            }

            if (todaysVerse) {
                currentVerseId = `verse_day_${todaysVerse.day}`;

                document.getElementById('bible-text').textContent = todaysVerse.verse;
                document.getElementById('bible-ref').textContent = todaysVerse.reference;

                const teilen = document.getElementById('vers-teilen');
                teilen.hidden = false;
                teilen.onclick = () => versTeilen({ vers: todaysVerse.verse, stelle: todaysVerse.reference }, 'logo_ohne_text.png');

                // Like-Zustand für den geladenen Vers initialisieren
                setupLikeSystem();
            }
        })
        .catch(error => {
            console.error('Fehler:', error);
            document.getElementById('bible-text').innerText = "Fehler beim Laden.";
        });

    // Likes: Zähler liegt in Supabase (supabase/likes.sql), pro Browser ein Like je Vers
    async function setupLikeSystem() {
        const likeBtn = document.getElementById('like-trigger');
        const anzeige = document.getElementById('like-count');
        const merker = `user_liked_${currentVerseId}`;

        let geliked = false;
        try { geliked = localStorage.getItem(merker) === "true"; } catch (e) {}

        let anzahl = geliked ? 1 : 0; // Ersatzwert, falls die Datenbank nicht antwortet
        try {
            const { data, error } = await sb.from('vers_likes').select('anzahl')
                .eq('site', SITE).eq('vers_key', currentVerseId).maybeSingle();
            if (error) throw error;
            anzahl = data ? data.anzahl : 0;
        } catch (e) { console.warn('Likes nicht ladbar (supabase/likes.sql ausgeführt?)', e); }

        function zeigen() {
            likeBtn.classList.toggle('liked', geliked);
            anzeige.textContent = anzahl;
        }
        zeigen();

        likeBtn.addEventListener('click', async () => {
            likeBtn.disabled = true;
            const delta = geliked ? -1 : 1;
            try {
                const { data, error } = await sb.rpc('vers_like', { p_site: SITE, p_key: currentVerseId, p_delta: delta });
                if (error) throw error;
                anzahl = data;
                geliked = !geliked;
                try { localStorage.setItem(merker, String(geliked)); } catch (e) {}
                zeigen();
            } catch (e) {
                console.error('Like konnte nicht gespeichert werden:', e);
            } finally {
                likeBtn.disabled = false;
            }
        });
    }
});
