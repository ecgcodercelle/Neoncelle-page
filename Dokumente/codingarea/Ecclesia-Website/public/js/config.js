// config.js – alle Einstellungen, die du ohne Programmieren ändern kannst.
window.ECC_CONFIG = {

    // Gottesdienst-Countdown + Live-Hinweis auf der Startseite (24 Stunden vorher sichtbar).
    // "Live" wird nach der Uhrzeit angezeigt (Sonntag ab hour:minute).
    gottesdienst: {
        weekday: 0,          // 0 = Sonntag
        hour: 10,
        minute: 0,           // Start des Livestreams / Gottesdienstes
        dauerMinuten: 120,   // so lange zeigt die Seite "Wir sind live"
        liveUrl: "https://www.youtube.com/channel/UCBHIhMa6xOFYWzA8vE7fU4w/live", // springt immer zum laufenden Stream
        timeZone: "Europe/Berlin"
    },

    // Kontakt- und Gebetsformular (kontakt.html).
    // Eins von beiden eintragen:
    //  - formEndpoint: z. B. "https://formspree.io/f/abcdwxyz" (kostenloses Konto bei formspree.io,
    //    dort die Mail-Adresse der Gemeinde hinterlegen) -> Nachrichten kommen direkt per Mail an.
    //  - kontaktEmail: Fallback, öffnet das Mail-Programm des Besuchers mit vorausgefülltem Text.
    formEndpoint: "",
    kontaktEmail: "",

    // Kleingruppenfinder aus ChurchTools (kleingruppen.html).
    // Leer lassen, solange es noch keinen Einbettungs-Link gibt.
    churchtoolsUrl: ""
};
