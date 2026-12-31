// i18n.js — englische Version der Website (aus Spaß ;)
// Schaltet per "EN / DE"-Link im Menü zwischen Deutsch und Englisch um. Gespeichert wird die Wahl im Browser.
// Übersetzt wird alles, was im Wörterbuch unten steht. Unbekannte Texte bleiben Deutsch
// (z. B. selbst eingegebene Wochenthemen, Team-Texte). Neue Übersetzungen einfach unten ergänzen.
(function () {
    if (window.__i18n) return; window.__i18n = true;

    const KEY = "ecclesiaLang";
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "de") {
        try { localStorage.setItem(KEY, q); } catch (e) {}
        try { const u = new URL(location.href); u.searchParams.delete("lang"); history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) {}
    }
    let lang = "de";
    try { lang = localStorage.getItem(KEY) || "de"; } catch (e) {}

    function addSwitch() {
        const menu = document.querySelector(".nav-menu");
        if (!menu || menu.querySelector(".lang-switch-li")) return !!(menu && menu.querySelector(".lang-switch-li"));
        const li = document.createElement("li");
        li.className = "lang-switch-li";
        li.innerHTML = `<a href="#" class="lang-switch" title="${lang === "en" ? "Deutsch" : "English"}">${lang === "en" ? "DE" : "EN"}</a>`;
        li.querySelector("a").addEventListener("click", e => {
            e.preventDefault();
            try { localStorage.setItem(KEY, lang === "en" ? "de" : "en"); } catch (er) {}
            location.reload();
        });
        menu.appendChild(li);
        return true;
    }
    const sw = new MutationObserver(() => { if (addSwitch()) { /* bleibt aktiv, falls Header neu gebaut wird */ } });
    function startSwitch() { addSwitch(); sw.observe(document.body, { childList: true, subtree: true }); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startSwitch); else startSwitch();

    const D = {
        "Leiter Coaching": "Leader coaching", "Gemeinde Intern": "Church internal", "Kleingruppe": "Small group",
        "Beziehung - austausch - geistliches Leben": "Relationship – sharing – spiritual life",
        "Team Zeiten": "Team times", "Für Leiter & Mitarbeitende in denn dienstgruppen": "For leaders & volunteers in the ministry teams",
        "Für Leiter & Mitarbeitende in den Dienstgruppen": "For leaders & volunteers in the ministry teams",
        "Royal Rangers": "Royal Rangers", "Come In": "Come In",
        // Navigation / allgemein
        "Home": "Home", "Über uns": "About us", "Kleingruppen": "Small groups", "Predigten": "Sermons", "Predigt": "Sermon",
        "Geben": "Give", "Kontakt": "Contact", "Gemeinde": "Church", "Connect": "Connect", "Intern": "Internal",
        "Impressum": "Legal notice", "Datenschutz": "Privacy policy", "Vision": "Vision", "Team": "Team",
        "Na, neu hier?": "New here?", "Na, neu hier": "New here", "Willkommen": "Welcome",
        "Mehr erfahren": "Learn more", "Jetzt anschauen": "Watch now", "Vision entdecken": "Discover our vision",
        "Ecclesia Church Celle": "Ecclesia Church Celle",
        // Slider
        "Schön, dass du da bist. Entdecke deine Möglichkeiten.": "Great to have you here. Discover what's possible.",
        "Aktuelle Predigt": "Latest sermon", "Unsere Visionen": "Our vision",
        "Verpasse keine Predigt – hier findest du die aktuellste.": "Don't miss a sermon – find the latest one here.",
        "Erfahre mehr über das, wofür wir als Gemeinde stehen.": "Find out what we stand for as a church.",
        "Der Gottesdienst läuft gerade – schau zu oder komm vorbei!": "The service is on right now – watch or come by!",
        "Predigt ansehen": "Watch sermon", "Livestream ansehen": "Watch livestream",
        // Startseite
        "Wochenevent": "Event of the week", "Diese Woche": "This week", "Lädt...": "Loading...",
        "Kinder und Jugendliche": "Children and youth", "Jeden Freitag": "Every Friday", "Kinder & Jugendliche": "Children & Youth",
        "Für Kinder und Jugendliche ist freitags etwas dabei.": "There is something for children and teenagers every Friday.",
        "Alle Events": "All events", "Gottesdienste und Events": "Services and events", "Sonntags": "Sundays",
        "Gottesdienste & Events": "Services & Events", "Mit Lobpreis, Predigt und Gemeinschaft für Groß und Klein.": "With worship, a sermon and community for young and old.",
        "Anfahrt & Infos": "Directions & info", "Unser Team": "Our team", "Lerne die Menschen hinter Ecclesia kennen": "Get to know the people behind Ecclesia",
        "Gemeinschaft": "Community", "Finde deine Kleingruppe": "Find your small group", "Jetzt Kleingruppe finden": "Find a small group now",
        "Das will ich unterstützen": "I want to support this", "Mit PayPal geben": "Give with PayPal", "Bankdaten": "Bank details",
        "IBAN kopieren": "Copy IBAN", "Kopiert ✓": "Copied ✓", "Gottesdienst": "Service", "Kindergottesdienst": "Children's service",
        "Anbetungsabend": "Worship night", "NEON Jugendgruppe": "NEON youth group", "1x/Monat": "once a month",
        "Thema Woche 1": "Topic week 1", "Thema Woche 2": "Topic week 2", "Thema Woche 3": "Topic week 3", "Thema Woche 4": "Topic week 4",
        // Na, neu hier
        "Schön, dass du da bist!": "Great to have you here!", "Alles Wichtige und Aktuelle – auf einen Blick.": "Everything important and current – at a glance.",
        "Gottesdienst in Celle": "Service in Celle", "Zeiten & Ort": "Times & place",
        "Sonntags feiern wir gemeinsam mit Lobpreis, Predigt und Gemeinschaft – für Groß und Klein. Hier findest du Zeiten und Ort.":
            "On Sundays we celebrate together with worship, a sermon and community – for young and old. Find times and place here.",
        "Kleingruppe": "Small group", "Kleingruppe finden": "Find a small group",
        "Der einfachste Weg, andere kennenzulernen und im Glauben zu wachsen.": "The easiest way to meet others and grow in faith.",
        "Jetzt finden": "Find now", "Café Come In": "Café Come In",
        "Jeden ersten Samstag im Monat ab 15:30 Uhr – komm einfach vorbei, auf einen Kaffee und ein gutes Gespräch.":
            "Every first Saturday of the month from 3:30 pm – just drop by for a coffee and a good conversation.",
        "Predigten nachschauen": "Watch sermons", "Etwas verpasst? In der Mediathek findest du alle Predigten zum Nachschauen.": "Missed something? In the media library you can watch all sermons.",
        "Zur Mediathek": "To the media library", "Weitere Ansagen aus dem Gottesdienst": "More announcements from the service",
        "Thema der Woche": "Topic of the week", "Weitere allgemeine Infos für dich": "More general info for you", "Wer wir sind": "Who we are",
        "Anfahrt": "Directions", "YouTube-Kanal": "YouTube channel", "Angebote für Kinder & Familien": "Offers for children & families",
        "Eltern-Kind-Raum": "Parent-and-child room", "Unser Team": "Our team",
        // Mediathek
        "Hier findest du alle Predigten und Videos unserer Gottesdienste.": "Here you'll find all sermons and videos from our services.",
        "Videos durchsuchen...": "Search videos...", "Videos durchsuchen": "Search videos", "Predigtreihen": "Sermon series", "Alle": "All",
        "Lade Videos vom YouTube-Kanal…": "Loading videos from the YouTube channel…", "Mehr Videos laden": "Load more videos",
        "Keine Videos gefunden": "No videos found", "Versuche einen anderen Suchbegriff.": "Try a different search term.",
        // Kontakt
        "Wir sind für dich da": "We're here for you", "Kontakt & Gebet": "Contact & Prayer",
        "Schreib uns eine Nachricht oder teile uns ein Gebetsanliegen mit. Wir melden uns und beten gern für dich.": "Send us a message or share a prayer request. We'll get back to you and gladly pray for you.",
        "Gebetsanliegen": "Prayer request", "Schreib uns": "Write to us", "Fragen, Anregungen oder einfach Hallo sagen – wir freuen uns auf deine Nachricht.": "Questions, suggestions or just say hello – we look forward to your message.",
        "Pflichtfeld – ohne diese Angabe können wir deine Nachricht nicht abschicken.": "Required field – we can't send your message without this.",
        "Dein Name *": "Your name *", "Vor- und Nachname": "First and last name", "E-Mail *": "Email *", "(für unsere Antwort)": "(for our reply)",
        "name@beispiel.de": "name@example.com", "Deine Nachricht *": "Your message *", "Wie können wir dir helfen?": "How can we help you?",
        "Ich bin einverstanden, dass meine Angaben zur Beantwortung meiner Anfrage verwendet werden. *": "I agree that my details may be used to answer my request. *",
        "Nachricht senden": "Send message", "Wofür dürfen wir beten?": "What may we pray for?",
        "Du entscheidest, wer dein Anliegen erfährt. Du kannst es auch ganz ohne Namen schicken.": "You decide who hears your request. You can also send it without a name.",
        "Dein Name": "Your name", "(gern auch leer lassen)": "(feel free to leave empty)", "Optional": "Optional",
        "Dein Gebetsanliegen *": "Your prayer request *", "Wie sollen wir damit umgehen?": "How should we handle it?",
        "Nur das Gebetsteam darf es wissen": "Only the prayer team may know", "Darf im Gottesdienst ohne Namen genannt werden": "May be mentioned in the service without a name",
        "E-Mail für eine Rückmeldung": "Email for a reply", "(optional)": "(optional)",
        "Ich bin einverstanden, dass meine Angaben für das Gebet verwendet werden. *": "I agree that my details may be used for prayer. *",
        "Gebetsanliegen senden": "Send prayer request",
        // Team
        "Diese Menschen sind für dich da – im Gottesdienst, in den Gruppen und im Alltag.": "These people are here for you – in the service, in the groups and in everyday life.",
        "Team wird geladen …": "Loading team …", "Hier stellt sich bald unser Team vor.": "Our team will be introduced here soon.",
        // Video
        "← ZURÜCK": "← BACK", "MEDIATHEK": "MEDIA LIBRARY", "Video wird geladen…": "Loading video…", "NOTIZEN": "NOTES", "Meine Notizen": "My notes",
        "Fett": "Bold", "Kursiv": "Italic", "Überschrift": "Heading", "Normaler Text": "Normal text", "Aufzählung": "Bullet list", "Nummerierte Liste": "Numbered list",
        "Links": "Left", "Zentriert": "Centered", "Rechts": "Right", "Schrift kleiner": "Smaller text", "Schrift größer": "Larger text",
        "Rückgängig": "Undo", "Wiederholen": "Redo", "Schreibe hier deine Notizen zur Predigt…": "Write your notes on the sermon here…",
        "Automatisch gespeichert": "Saved automatically", "↓ NOTIZEN HERUNTERLADEN": "↓ DOWNLOAD NOTES", "VIDEO": "VIDEO",
        "VIDEO AUF YOUTUBE ÖFFNEN ↗": "OPEN VIDEO ON YOUTUBE ↗", "Vollbild mit Notizen": "Fullscreen with notes", "⛶ Vollbild mit Notizen": "⛶ Fullscreen with notes",
        "Predigt & Notizen": "Sermon & notes", "Schließen ✕": "Close ✕",
        // Live / Countdown
        "Gerade jetzt": "Right now", "Wir sind live – schau zu oder komm vorbei!": "We're live – watch or come by!",
        "Nächster Livestream": "Next livestream", "Königsberger Str. 47, Celle · oder bequem von zu Hause": "Königsberger Str. 47, Celle · or comfortably from home",
        // Cookies
        "Wir respektieren deine Privatsphäre": "We respect your privacy",
        "Wir nutzen technisch notwendige Speicherung (z. B. für deine Notizen) und binden Inhalte von YouTube und Google Maps ein. Dabei können Daten an diese Anbieter übertragen werden. Du entscheidest, was du zulässt.":
            "We use technically necessary storage (e.g. for your notes) and embed content from YouTube and Google Maps. Data may be transferred to these providers. You decide what to allow.",
        "Alle akzeptieren": "Accept all", "Nur notwendige": "Necessary only",
        // Bilder, Kopf- und Fußzeile
        "Bild 1": "Image 1",
        "Bild 2": "Image 2",
        "Bild 3": "Image 3",
        "Ecclesia Logo": "Ecclesia logo",
        "Menü öffnen": "Open menu",
        "Menü schließen": "Close menu",
        "Mitmachen": "Get involved",
        "Kontakt aufnehmen": "Get in touch",
        "Ecclesia Church Celle — Mehr Himmel auf Erden!": "Ecclesia Church Celle — More heaven on earth!",
        "Königsberger Str. 47": "Königsberger Str. 47",
        "Königsberger Str. 47, Celle": "Königsberger Str. 47, Celle",
        "Cookie-Hinweis": "Cookie notice",
        "Glauben leben": "Living faith",
        "Hier steht die Beschreibung für das Thema der ersten Woche des Monats.": "The description of the topic for the first week of the month goes here.",
        "Hier steht die Beschreibung für das Thema der zweiten Woche des Monats.": "The description of the topic for the second week of the month goes here.",
        "Hier steht die Beschreibung für das Thema der dritten Woche des Monats.": "The description of the topic for the third week of the month goes here.",
        "Hier steht die Beschreibung für das Thema der vierten Woche des Monats.": "The description of the topic for the fourth week of the month goes here.",
        // Café Come In
        "Jeden ersten Samstag im Monat ab 15:30 Uhr": "Every first Saturday of the month from 3:30 pm",
        "Unser Gemeindecafé": "Our church café",
        "Unser Gemeindecafé öffnet an jedem ersten Samstag im Monat seine Türen. Ab 15:30 Uhr freuen wir uns darauf, dich bei uns im Gemeindehaus zu begrüßen. Es erwarten dich in gemütlicher Atmosphäre Getränke, Kaffee, Tee und Gebäck!": "Our church café opens its doors every first Saturday of the month. From 3:30 pm we look forward to welcoming you at our church building. Drinks, coffee, tea and pastries await you in a cosy atmosphere!",
        "Gemeinschaft beim Café Come In": "Community at Café Come In",
        "Come in & schau vorbei": "Come in & drop by",
        "Es wird viel erzählt und sich ausgetauscht, und der Nachmittag vergeht oft viel zu schnell. Wir möchten betonen, dass das Café für alle geöffnet hat, jeder ist uns herzlich willkommen – auch Kinder sind gern gesehene Gäste!": "There is plenty of chatting and sharing, and the afternoon often flies by. The café really is open to everyone, and each person is warmly welcome – children too!",
        "Neugierig geworden? Dann „Come in\" und schau vorbei, wir freuen uns auf dich!": "Curious? Then “come in” and drop by – we look forward to seeing you!",
        "Wir freuen uns auf dich": "We look forward to seeing you",
        "Bis zum ersten Samstag": "See you on the first Saturday",
        "Neugierig geworden? Dann „Come in\" — wir freuen uns auf dich!": "Curious? Then “come in” — we look forward to seeing you!",
        // Gottesdienst (Sätze mit Links bestehen aus mehreren Teilen)
        "Jeden Sonntag um 10:30 Uhr": "Every Sunday at 10:30 am",
        "Unsere Gottesdienste leben mit Musik und alltagsrelevanter Verkündigung. Alle, von klein bis groß, sind herzlich willkommen. Unsere Inhalte sind biblischen Ursprungs und christuszentriert. Parallel zum Gottesdienst besteht die Möglichkeit, Angebote für verschiedene Altersgruppen der Kinder wahr zu nehmen. Nach dem Gottesdienst lieben wir es, bei einem Kaffee Gemeinschaft zu pflegen und Menschen kennenzulernen. Wir freuen uns, wenn wir dich nächsten Sonntag sehen würden.": "Our services are full of music and preaching that is relevant to everyday life. Everyone, young and old, is warmly welcome. What we teach is rooted in the Bible and centred on Christ. During the service there are activities for children of different ages. After the service we love to spend time together over a coffee and get to know people. We would be delighted to see you next Sunday.",
        "Was erwartet mich": "What to expect",
        "Was erwartet mich?": "What can I expect?",
        "Ablauf": "What happens",
        "Der Gottesdienst am Sonntag dauert ca. 90 Minuten. Du darfst dich auf eine entspannte und freundliche Atmosphäre freuen. Unser Gottesdienst beginnt mit zeitgemäßer Musik und geht in eine praktische und für dein Leben relevante": "The Sunday service lasts about 90 minutes. You can look forward to a relaxed and friendly atmosphere. Our service begins with contemporary music and leads into a practical and relevant",
        "über.": "for your life.",
        "Deine": "Your",
        "Kinder": "Children",
        "werden von Mitarbeitern betreut (Eltern von 0-3-jährigen sind in unserem Eltern-Kind-Raum mit Tonübertragung willkommen). Nach dem Gottesdienst kannst du in Gemeinschaft Kaffee und Kuchen in unserem Bistro genießen.": "are looked after by our team (parents of 0–3-year-olds are welcome in our parent-and-child room, where you can hear the service). Afterwards you can enjoy coffee and cake together in our bistro.",
        "Anfahrt Königsberger Str. 47, Celle": "Directions to Königsberger Str. 47, Celle",
        "Gibt es Parkmöglichkeiten?": "Is there parking?",
        "Wir haben auf unserem Gelände Parkplätze. Außerdem kann man kostenlos in den Nebenstraßen parken. Schau dir die Gemeinde auf": "We have parking spaces on our grounds. You can also park for free in the side streets. Take a look at the church on",
        "Google Maps": "Google Maps",
        "an.": ".",
        "Anschluss finden": "Getting connected",
        "Wie kann ich andere kennenlernen und Anschluss finden?": "How can I meet others and get connected?",
        "Dafür gibt es verschiedene Möglichkeiten. Dein erster Schritt ist, an unserem": "There are several ways to do this. Your first step is to take part in our",
        "Alphakurs": "Alpha course",
        "teilzunehmen oder dich einer unserer": "or to join one of our",
        "anzuschließen. Bei all dem kannst du Freundschaften aufbauen und mehr über das Leben und die Gemeinde erfahren. Währenddessen bekommst du die Möglichkeit, in deinem Glauben zu wachsen.": ". Along the way you can build friendships, learn more about life and the church, and grow in your faith.",
        "Bis Sonntag": "See you on Sunday",
        "Wir freuen uns, wenn wir dich nächsten Sonntag sehen würden!": "We would be delighted to see you next Sunday!",
        // Kindergottesdienst
        "Kinder & Familien": "Children & families",
        "Kinder gehören fest zum Bild unserer Gemeinde. Daher ist uns auch eine altersgerechte Begleitung während des Gottesdienstes durch verschiedene Kindergottesdienstgruppen wichtig.": "Children are an integral part of our church. That is why it matters to us to offer groups suited to their age during the service.",
        "bis 3 Jahre": "up to 3 years",
        "Unsere Krabbelgruppe": "Our toddler group",
        "Eltern, die ihre Säuglinge und Kleinkinder betreuen müssen, haben die Möglichkeit, im an den Gemeinderaum angrenzenden Krabbelraum mit Tonübertragung und Sicht in den Gottesdienstraum, die Veranstaltung zu verfolgen.": "Parents looking after babies and toddlers can follow the service from the toddler room next to the main hall, with live sound and a view into the hall.",
        "Kinder ab dem Kindergarten": "Children from nursery age",
        "Unsere Kindergruppen": "Our children's groups",
        "Unsere Kindergruppen finden parallel zum Gottesdienst statt, dabei starten sie gemeinsam mit den Erwachsenen. Anschließend gehen diese in ihren Kindergottesdienst. Die Kinder beginnen mit einer gemeinsamen Zeit, einem Plenum. In diesem Plenum wird gesungen, und ein Kernthema anschaulich vermittelt. Dann gehen die Kinder in ihre unterschiedlichen Altersgruppen, in denen sie das Thema altersentsprechend aufarbeiten: die Kleinen eher spielerisch, bei den Großen wird das Ganze noch vertieft und ergänzt.": "Our children's groups take place during the service. The children start together with the adults and then go to their own children's service. They begin with a time all together, with singing and a vivid introduction to a key topic. Then they split into their age groups and explore the topic in a way that suits their age: more playfully for the little ones, in more depth for the older ones.",
        "Vorschule (ab 3 Jahre bis etwa 6 Jahre)": "Preschool (ages 3 to about 6)",
        "Kinderstunde (1. bis 4. Schulklasse)": "Children's hour (school years 1 to 4)",
        "Jungschar (5. bis 6. Schulklasse)": "Juniors (school years 5 to 6)",
        "Unser Ziel ist es, die Kinder durch die Themenreihen zu ermutigen, zu stärken, und ihre Freundschaft zu Gott zu vertiefen. Gott zu ehren und zu achten und ihm zu vertrauen, ist die wichtigste Entscheidung, damit das Leben gelingt und wir am Ziel ankommen. Statt Angst vor Gott zu haben, möchten wir Respekt und Ehrfurcht vor dem Schöpfer dieser Welt entwickeln und seine Liebe verstehen und erfahren.": "Our aim is to encourage and strengthen the children through the topic series and to deepen their friendship with God. Honouring, respecting and trusting God is the most important decision for a life that succeeds and reaches its goal. Instead of being afraid of God, we want to develop respect and awe for the Creator of this world, and to understand and experience his love.",
        // Kleingruppen
        "Kleingruppen finden": "Find small groups",
        "Ob Alter, Wohnort oder Interesse — hier findest du eine Kleingruppe, die zu dir passt.": "Whether by age, location or interest — here you'll find a small group that suits you.",
        "ChurchTools Kleingruppenfinder": "ChurchTools small group finder",
        "Wir finden eine Gruppe für dich": "We'll find a group for you",
        "Schreib uns kurz, was dich interessiert – wir melden uns mit passenden Kleingruppen bei dir.": "Drop us a line about what interests you – we'll get back to you with small groups that fit.",
        // Über uns (Sätze mit Links bestehen aus mehreren Teilen)
        "Warum wir Gemeinde lieben?": "Why do we love church?",
        "Warum wir Gemeinde lieben": "Why we love church",
        "Unsere Vision": "Our vision",
        "Weil sie ein Ort ist, an dem Menschen Gott begegnen – und einander. Diese Erfahrungen prägen uns und verbinden uns über alle Unterschiede hinweg.": "Because it is a place where people encounter God – and each other. These experiences shape us and unite us across all our differences.",
        "„Wovon das Herz voll ist, davon spricht der Mund“ (Lukas 6,45)": "“The mouth speaks of what fills the heart” (Luke 6:45)",
        "Wir laden dich ein, diese liebevolle Begegnung mit Gott in unseren Gottesdiensten oder Kleingruppen zu erleben. Über unser Gemeindeleben hinaus ist uns wichtig, an allen Orten unseres Lebens mit dem, was uns Gott geschenkt hat, positiv Einfluss zu nehmen.": "We invite you to experience this loving encounter with God in our services or small groups. Beyond church life, it matters to us to be a positive influence everywhere we live, with what God has given us.",
        "Gemeinde Celle": "Church in Celle",
        "Dein Weg bei uns": "Your journey with us",
        "Diese Vision verfolgen wir in 4 Schritten": "We pursue this vision in 4 steps",
        "Gott kennen": "Know God",
        "– durch unsere Gottesdienste.": "– through our services.",
        "Im Glauben wachsen": "Grow in faith",
        "– durch unsere Kleingruppen.": "– through our small groups.",
        "Den nächsten Schritt gehen": "Take the next step",
        "– durch unseren Alphakurs.": "– through our Alpha course.",
        "Ankommen & Freunde finden": "Settle in & find friends",
        "– z.B. beim Café Come In.": "– e.g. at Café Come In.",
        "Kraft für den Alltag": "Strength for everyday life",
        "Unsere": "Our",
        "Gottesdienste": "Services",
        "Mit inspirierender Musik und lebensnahen": "With inspiring music and down-to-earth",
        "möchten wir Kraft für den Alltag schenken. Jeder ist herzlich willkommen! Unsere Botschaften sind lebensnah, biblisch und jesuszentriert. Kinder sind herzlich willkommen! Für sie gibt es parallel zum Gottesdienst altersgerechte": ", we want to give strength for everyday life. Everyone is warmly welcome! Our messages are down-to-earth, biblical and centred on Jesus. Children are very welcome! During the service there are age-appropriate",
        "Kindergottesdienste": "Children's services",
        "Die Ecclesia-Celle ist eine freie evangelische Gemeinde. „Frei\" bedeutet, dass Mitgliedschaft und Spenden vollkommen freiwillig sind – unsere Gemeinde trägt sich ausschließlich durch Spenden.": "Ecclesia Celle is a free Protestant church. “Free” means that membership and giving are entirely voluntary – our church is funded solely by donations.",
        "Wir sind Teil der": "We are part of",
        "ECCLESIA-Kirchen e.V.": "ECCLESIA-Kirchen e.V.",
        "mit Sitz in Solingen und gehören zum Bund Freikirchlicher": "based in Solingen, and belong to the German federation of Pentecostal churches, Bund Freikirchlicher",
        "Pfingstgemeinden KdöR (BFP)": "Pfingstgemeinden KdöR (BFP)",
        "mit Sitz in Erzhausen. Außerdem pflegen wir eine enge Verbindung zu anderen Gemeinden in Celle, insbesondere durch die": "based in Erzhausen. We also keep close ties with other churches in Celle, especially through the",
        "Evangelische Allianz Celle": "Evangelical Alliance Celle",
        "Komm vorbei": "Come and visit",
        "Möchtest du mehr erfahren? Dann komm vorbei – wir freuen uns auf dich!": "Would you like to know more? Then come and visit – we look forward to seeing you!",
        // Meldungen aus Skripten
        "Heute": "Today",
        "Morgen": "Tomorrow",
        "Live-Übersetzung": "Live translation",
        "Bald geht’s los": "Starting soon",
        "Gottesdienst startet in": "Service starts in",
        "Std": "Hrs",
        "Min": "Min",
        "Sek": "Sec",
        "Bitte fülle die Pflichtfelder aus.": "Please fill in the required fields.",
        "Bitte stimme der Verwendung deiner Angaben zu.": "Please agree to the use of your details.",
        "Danke! Dein Gebetsanliegen ist bei uns angekommen.": "Thank you! We have received your prayer request.",
        "Danke für deine Nachricht! Wir melden uns bei dir.": "Thank you for your message! We'll get back to you.",
        "Das Formular ist gerade nicht erreichbar. Sprich uns bitte nach dem Gottesdienst an.": "The form is currently unavailable. Please talk to us after the service.",
        "Dein Mail-Programm öffnet sich. Bitte dort noch auf „Senden“ drücken.": "Your email app is opening. Please press “Send” there.",
        "Wird gesendet …": "Sending …",
        "Das hat leider nicht geklappt. Bitte versuche es später noch einmal.": "Sorry, that didn't work. Please try again later.",
        "Das Team konnte gerade nicht geladen werden.": "The team could not be loaded right now.",
        "Versuche einen anderen Suchbegriff oder wähle „Alle“.": "Try a different search term or choose “All”.",
        "Die Videos konnten gerade nicht automatisch geladen werden.": "The videos could not be loaded automatically right now.",
        "Schau direkt auf": "Please visit",
        "unserem YouTube-Kanal": "our YouTube channel",
        "vorbei.": "directly.",
        "YouTube Video": "YouTube video",
        "Kein Video ausgewählt.": "No video selected.",
        "Keine Videos gefunden.": "No videos found.",
        "✓ Automatisch gespeichert": "✓ Saved automatically",
        "Speichern nicht möglich": "Unable to save",
        "Es sind noch keine Notizen vorhanden.": "There are no notes yet.",
        // Team-/Gottesdienst-Standard
        "Gemeinde": "Church"
    };

    window.__i18nDict = D; // für die Admin-Seite "Übersetzung"
    if (lang !== "en" || window.__i18nNoApply) return;
    document.documentElement.lang = "en";

    const WD = { Montag: "Monday", Dienstag: "Tuesday", Mittwoch: "Wednesday", Donnerstag: "Thursday", Freitag: "Friday", Samstag: "Saturday", Sonntag: "Sunday" };
    const MON = { Januar: "January", Februar: "February", "März": "March", April: "April", Mai: "May", Juni: "June", Juli: "July", August: "August",
        September: "September", Oktober: "October", November: "November", Dezember: "December" };
    const wdRe = Object.keys(WD).join("|"), monRe = Object.keys(MON).join("|");

    function uhr(h, m) { const H = +h; return (H % 12 || 12) + ":" + m + (H >= 12 ? " pm" : " am"); }

    function datum(d, mo, y) { return Object.values(MON)[mo - 1] + " " + (+d) + ", " + y; }

    // Texte mit Variablen
    const R = [
        [/^Jetzt live: (.*)$/s, (m, t) => "Live now: " + t],
        [/^(.*) – wir sind live!$/s, (m, t) => t + " – we're live!"],
        [/^(Heute|Morgen), (\d\d):(\d\d) Uhr$/, (m, d, h, mi) => (d === "Heute" ? "Today" : "Tomorrow") + ", " + uhr(h, mi)],
        [new RegExp("^(" + wdRe + "), (\\d\\d):(\\d\\d) Uhr · Königsberger Str\\. 47, Celle$"), (m, d, h, mi) => WD[d] + ", " + uhr(h, mi) + " · Königsberger Str. 47, Celle"],
        [new RegExp("^(" + wdRe + "), (\\d{1,2})\\. (" + monRe + "), (\\d\\d):(\\d\\d) Uhr$"), (m, d, day, mon, h, mi) => WD[d] + ", " + MON[mon] + " " + day + ", " + uhr(h, mi)],
        [/^(\d+) Tg (\d\d:\d\d:\d\d)$/, (m, d, t) => d + " d " + t],
        [/^Mehr Videos laden \((\d+) weitere\)$/, (m, n) => "Load more videos (" + n + " more)"],
        [/^Woche (\d)$/, (m, n) => "Week " + n],
        [/^Aktuelle Predigt vom (\d{1,2})\.(\d{1,2})\.(\d{4})\.$/, (m, d, mo, y) => "Latest sermon from " + datum(d, mo, y) + "."],
        [/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, (m, d, mo, y) => datum(d, mo, y)],
        [/^(.+?) · (Königsberger Str\. 47, Celle.*)$/, (m, a, b) => tr(a) + " · " + tr(b)],
        [/^(\d+) ungespeicherte/, null],
        [/^(\d\d):(\d\d)$/, null]
    ].filter(r => r[1]);

    let LC = null, LCn = 0;
    const nk = t => t.toLowerCase().replace(/[–—‐-]/g, "-").replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
    function tr(s) {
        const key = s.replace(/\s+/g, " ").trim();
        if (!key) return s;
        let out = D[key];
        if (out === undefined) { // Groß-/Kleinschreibung, Gedankenstriche und Leerzeichen großzügig behandeln
            const k2 = nk(key);
            if (!LC || LCn !== Object.keys(D).length) { LC = {}; Object.keys(D).forEach(k => { LC[nk(k)] = D[k]; }); LCn = Object.keys(D).length; }
            out = LC[k2];
        }
        if (out === undefined) for (const [re, fn] of R) { if (re.test(key)) { out = key.replace(re, fn); break; } }
        if (out === undefined) return s;
        const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
        return lead + out + trail;
    }

    // Links mitten im Satz ("... relevante <a>Predigt</a> über."): im Englischen klein schreiben
    const KLEIN = new Set(["Predigt", "Predigten", "Kinder", "Kleingruppen", "Gottesdienste", "Kindergottesdienste"]);
    function imSatz(node) {
        const a = node.parentNode, vor = a && a.nodeName === "A" && a.previousSibling;
        return !!(vor && vor.nodeType === 3 && vor.nodeValue.trim() && KLEIN.has(node.nodeValue.trim()));
    }
    window.__i18nTr = tr; // für site-content.js

    const ATTR = ["alt", "placeholder", "title", "aria-label", "data-placeholder"];
    function nodeTr(root) {
        if (root.nodeType === 3) {
            const p = root.parentNode && root.parentNode.nodeName;
            if (p === "SCRIPT" || p === "STYLE" || p === "TEXTAREA") return;
            if (root.parentElement && root.parentElement.closest("#notes-editor")) return; // eigene Notizen nie anfassen
            let n = tr(root.nodeValue);
            if (imSatz(root)) n = n.toLowerCase();
            if (/^\s+[.,]/.test(n)) n = n.trimStart(); // kein Leerzeichen vor Satzzeichen
            if (n !== root.nodeValue) root.nodeValue = n;
            return;
        }
        if (root.nodeType !== 1 || ["SCRIPT", "STYLE"].includes(root.nodeName)) return;
        if (root.parentElement && root.parentElement.closest("#notes-editor")) return;
        ATTR.forEach(a => { if (root.hasAttribute(a)) { const v = root.getAttribute(a), n = tr(v); if (n !== v) root.setAttribute(a, n); } });
        if (root.id === "notes-editor") return; // nur der Platzhalter wird übersetzt, nicht die Notizen
        root.childNodes.forEach(nodeTr);
    }

    function all() { nodeTr(document.body); if (document.title) document.title = document.title.split(" — ").map(tr).join(" — "); }
    const obs = new MutationObserver(muts => {
        obs.disconnect();
        muts.forEach(m => {
            if (m.type === "childList") m.addedNodes.forEach(nodeTr);
            else if (m.type === "characterData") nodeTr(m.target);
            else if (m.type === "attributes") nodeTr(m.target);
        });
        obs.observe(document.body, cfg);
    });
    const cfg = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR };
    const alertDe = window.alert.bind(window);
    window.alert = t => alertDe(tr(String(t)));
    function start() { all(); obs.observe(document.body, cfg); }

    // Eigene Übersetzungen aus dem Admin laden (überschreiben das eingebaute Wörterbuch)
    function eigene() {
        const SB_URL = "https://akddwqnuhnpkykfbbxgl.supabase.co", SB_KEY = "sb_publishable_G92WbHSoWK8mkx4_ed-nTw_3fSlaN2z";
        const CK = "ecclesiaI18nCustom";
        try { const c = JSON.parse(sessionStorage.getItem(CK) || "null"); if (c && Date.now() - c.t < 600000) return Promise.resolve(c.v); } catch (e) {}
        return fetch(`${SB_URL}/rest/v1/uebersetzungen?select=de,en`, { headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY } })
            .then(r => r.ok ? r.json() : [])
            .then(v => { try { sessionStorage.setItem(CK, JSON.stringify({ t: Date.now(), v })); } catch (e) {} return v; })
            .catch(() => []);
    }
    const warte = Promise.race([eigene(), new Promise(r => setTimeout(() => r([]), 1500))]);
    warte.then(list => {
        (list || []).forEach(r => { if (r.de && r.en) D[r.de.replace(/\s+/g, " ").trim()] = r.en; });
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
    });
})();
