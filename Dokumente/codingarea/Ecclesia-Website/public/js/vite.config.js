import { resolve } from "path";
import { defineConfig } from "vite";

// base "./" -> funktioniert auf GitHub Pages (auch unter /repo-name/) und lokal
export default defineConfig({
    base: "./",
    build: {
        rollupOptions: {
            input: {
                main: resolve(__dirname, "index.html"),
                admin: resolve(__dirname, "admin.html"),
                kleingruppen: resolve(__dirname, "kleingruppen.html"),
                ueberUns: resolve(__dirname, "ueber-uns.html"),
                gottesdienst: resolve(__dirname, "gottesdienst.html"),
                kindergottesdienst: resolve(__dirname, "kindergottesdienst.html"),
                mediathek: resolve(__dirname, "mediathek.html"),
                video: resolve(__dirname, "video.html"),
                cafeComeIn: resolve(__dirname, "cafe-come-in.html"),
                naNeuHier: resolve(__dirname, "na-neu-hier.html"),
                kontakt: resolve(__dirname, "kontakt.html"),
                team: resolve(__dirname, "team.html"),
                adminStreams: resolve(__dirname, "admin-streams.html"),
                adminTeamseite: resolve(__dirname, "admin-teamseite.html"),
                adminEditor: resolve(__dirname, "admin-editor.html"),
                adminReihen: resolve(__dirname, "admin-reihen.html"),
                adminUebersetzung: resolve(__dirname, "admin-uebersetzung.html")
            }
        }
    }
});
