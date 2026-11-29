# Liora-Story-App
## Avatarprofile und Basisstile

Die Profilverwaltung liegt in `avatar-profiles.js` und `avatar-profiles.css`.
Sie verwendet die bestehende StoryApp-Kundenanmeldung und die separate
Supabase Edge Function `avatar-profiles`.

- Profile werden nach der vom Server geprüften Kunden-E-Mail getrennt.
- Runde Bild-Bubbles dienen zur Auswahl; ohne Bild erscheinen Initialen.
- Maximal drei aktive Profile pro Kundenzugang, per Datenbank-Trigger mit
  Transaktionssperre auch bei gleichzeitigen Anfragen von mehreren Geräten.
- Eine vom Browser gelieferte Eigentümer-E-Mail wird ignoriert.
- Vorschaubilder werden vor dem Speichern auf 320 × 320 Pixel verkleinert.
  Sie dienen nur zur Orientierung und werden nicht an ChatGPT übertragen.
- Auswahl übernimmt Basisstil, Farben, Bildstil und Schriftwirkung. Outfit,
  Collage und Textwirkung bleiben Story-Einstellungen.
- Feste Merkmale und Persönlichkeit werden ohne Vorschaubild an den fertigen
  Prompt angehängt; die bestehende Prompt-API muss nicht verändert werden.
- Profile werden nur ausdrücklich gespeichert, nicht bei jeder Storyänderung.
- Bei ausgewähltem Profil sind die doppelten Basisfelder in „Mein Stil“
  ausgeblendet. Änderungen erfolgen ausschliesslich im Avatarprofil. Ohne
  Auswahl sind manuelle Angaben möglich; beim Abwählen werden die vorherigen
  manuellen Basiswerte wiederhergestellt.
- Ein kurzer Kopierprompt hilft, aus dem im Chat hochgeladenen Avatarbild eine
  knappe Beschreibung der sichtbaren festen Merkmale zu erstellen.
- Versionsprüfung verhindert unbemerktes Überschreiben durch ein zweites Gerät.
- Entfernen markiert Profile als gelöscht; die Zeilen bleiben wiederherstellbar.
- Keine öffentliche Bildablage und keine Profil-Caches im Service Worker.

### Bereitstellung

1. Migration `supabase/migrations/202611290001_story_avatar_profiles.sql` im
   StoryApp-Projekt anwenden. Danach die Migration
   `supabase/migrations/202611290002_limit_avatar_profiles.sql` anwenden.
2. `supabase functions deploy avatar-profiles --project-ref miipmstfeyfusbtebbkj`.
   Die JWT-Gateway-Prüfung bleibt aktiv (`supabase/config.toml`). Zusätzlich
   wird bei jedem Aufruf `generate-story-prompt` mit `action: check-access`
   aufgerufen. Nur geprüfte Kundensitzungen erhalten Profilzugriff.
3. Statische Dateien über GitHub Pages veröffentlichen.

Für eine Dashboard-Bereitstellung kann der Inhalt von `handler.mjs` (ohne
`export`) vor `index.ts` eingefügt und dessen lokaler Handler-Import entfernt
werden. Es werden ausschliesslich die vorhandenen Supabase-Umgebungsvariablen
verwendet; keine Service-Schlüssel gehören in die statische App oder Git.

Tests: `node --test tests/*.test.mjs`.

## News aus dem Adminbereich

`news.js` lädt die aktuelle veröffentlichte Nachricht für angemeldete Kundinnen.
Der News-Link oben springt zum Bereich am Seitenende. Bei ungelesenen Änderungen
pulsiert er dezent; `prefers-reduced-motion` deaktiviert die Animation.

Admins bearbeiten Überschrift, Nachricht, optionalen HTTPS-Link und Sichtbarkeit
im bestehenden Adminbereich. Die neue Edge Function `story-news` prüft für jeden
Schreibzugriff den bestehenden Admin-Token über `check-access`. Kundentokens
können keine News veröffentlichen oder ausgeblendete Entwürfe lesen.

Vor der Veröffentlichung der statischen Dateien die Migration
`202611290003_story_app_news.sql` anwenden und `story-news` bereitstellen.
Der bestehende JWT-Gateway-Schutz bleibt aktiv. Nachrichten werden als Text
angezeigt, nicht als ausführbares HTML. Versionsprüfungen verhindern unbemerktes
Überschreiben durch ein zweites Adminfenster. Es wird kein Mailinglisten-Abo
angelegt und es werden keine Newsletter-E-Mails versendet.
