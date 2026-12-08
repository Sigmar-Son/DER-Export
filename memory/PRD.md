# Wiki DM Studio - Product Requirements Document

## Original Problem Statement
A tabletop RPG session management tool for a **Lord of the Rings RPG** ("Herr der Ringe"), built for a group of friends. The app supports the narrative elements of the Game Master (Spielleiter) — it does NOT replace the storytelling but enhances it with practical tools.

## Design Vision & Context
- **Thematic Inspiration**: Lord of the Rings, Baldur's Gate, Skyrim, Dungeons & Dragons
- **Goal**: Pragmatic AND atmospheric — functional tools wrapped in immersive Middle-earth aesthetics
- **Target Users**: One Game Master (Spielleiter/DM) and their player group
- **Philosophy**: The app supports the DM's narrative. Every feature must serve either the DM's workflow or the players' immersion. No feature should distract from the story being told at the table.
- **Language**: German (UI, labels, tooltips)

## Core Architecture
- **Frontend**: React (CRA) with Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI (Python) with Motor (async MongoDB)
- **Database**: MongoDB
- **File Storage**: Local filesystem for uploaded images

## Key Features Implemented
### Session Management
- Create/delete sessions with party name, DM name, password
- Player join via link, profile creation
- Session export/import (JSON with base64-encoded images)

### Dice Roller
- W6 dice system with conditions (Bevorzugt, Benachteiligt, Verzweifelt, Erschöpft)
- Secret rolls for DM
- Roll history per session

### Character Sheets
- Player profiles with editable overlay values
- DM can view any player's character sheet (read-only)

### Logbook
- Session logbook entries by DM and players
- Auto-save on tab switch

### Arena / Event System
- **Event Architecture (Mar 2026)**: Browser-tab strip below main nav, only visible on Event tab
- **Event creation**: Hover over "Event" tab → Dropdown: "Neues Event" (submenu Kampf/Reise) | "Event Historie"
- **Event tabs**: Show active/preparation events sorted oldest-first; DM can close via "×" (hover)
- **Reise-Ampel (Mar 2026)**: Reise.jsx mit 3-Punkt-Status: Gelb (Vorbereitung/DM only) → Grün (Aktiv/alle) → Rot (Archivieren). SSE-Sync. PUT /events/{id} für Status-Transition.
- **Event Historie**: Shows all archived events with type, name, and timestamp
- Enemy badge system (create, edit, deploy to combat)
- Grid-based arena with hero positioning
- Header artwork image

### Story (DM Only)
- Story writing tool for DM

### Rules Wiki (Regeln Tab)
- Two-panel layout: sidebar (topics + rulebooks) | content area
- **Topics & Articles**: DM can CRUD topics and text articles
- **Regelwerke (Image Galleries)**: DM uploads multiple JPGs per rulebook
- **Viewer**: Fixed A4-sized (210mm width) image viewer with page navigation
- **Permissions**: DM has full CRUD, players have read-only
- **Export/Import**: All wiki data (topics, articles, documents + base64 images) included in session export

## Data Collections
- `sessions`, `character_overlay`, `character_notes`
- `logbook_entries`, `stories`
- `arena_enemies`, `arena_active_enemies`, `arena_combat_status`, `arena_combat_positions`
- `arena_archives`, `session_events`
- `wiki_topics`, `wiki_articles`, `wiki_documents`
- `dice_rolls`, `session_imports`

## Key DB Schema
- `session_events`: `{ id, sessionId, eventType: ("kampf" | "reise"), eventName, status: ("vorbereitung" | "aktiv" | "archiviert"), createdAt, updatedAt }`
- `arena_active_enemies`: includes `eventId` field linking to session_event
- `arena_combat_positions`: includes `eventId` field

## Key API Endpoints (Events)
- `POST /api/sessions/{id}/events` – creates new event (kampf/reise)
- `GET /api/sessions/{id}/events` – lists all events for session
- `PUT /api/sessions/{id}/events/{event_id}` – updates event (name, status)
- `POST /api/sessions/{id}/events/{event_id}/archive` – archives event + arena data
- `PUT /api/sessions/{id}/music` – DM broadcasts music state (videoId, isPlaying, currentTime, videoTitle) via SSE

## What's Been Completed (Feb–Mar 2026)
- [x] Rules Wiki full CRUD (topics, articles, image galleries)
- [x] JPG viewer with fixed A4 sizing (non-scaling)
- [x] Wiki data integrated into session export/import (including base64 images)
- [x] Arena header artwork image
- [x] Arena Archives (vergangene Events) in Export/Import
- [x] DM21 Button Layout fix (Export/Import on first row, Undo smaller on second row)
- [x] **Arena Library Split**: Feindlich/Freundlich single-action toggle with creatureType field
- [x] **Normalized Badge Sizing**: Fixed 480px badge width, 540px Card frame, no screen scaling
- [x] **Badge Layout**: Attributsstufe diamond moved to right side next to Bearbeiten button
- [x] **Friendly NPCs in Arena**: NPCs behave like players (positionable by DM), teal badges
- [x] **Backend Bug Fix**: Removed undefined `_get_json_body()`, all event endpoints now use FastAPI Request
- [x] **Event Tab Architecture (Mar 2026)**: Browser-style tab strip below main nav, persistent across all tabs, DM creates events via "+ Neu" dropdown, parallel events supported, SSE real-time sync
- [x] **Reise Event View (Mar 2026)**:
  - Ampel (traffic light) status: Vorbereitung → Aktiv → Archiviert
  - Editable title, Ausgangspunkt, Ziel fields
  - **Perlenkette**: Elegant pearl chain day tracker with golden pearls
  - **Rubin-Edelstein**: Diamond-shaped ruby gem with gold setting marks current day
  - **Day Navigation**: Arrow buttons for DM to navigate between days
  - **Reiserollen**: Anführer, Jäger, Späher, Kundschafter - multiple players per role allowed
  - **Erschöpfungs-System**: Footprint icons per player, DM can adjust via +/- buttons
  - Full SSE real-time sync for roles, exhaustion, and all fields
- [x] **STANDARDS.md Update**: Added User-Identifikation section (profile.id as primary identifier)

## Known Issues
- Minor: "Maximum update depth exceeded" React warning (pre-existing, non-functional)

## Recent Bug Fixes (Apr 2026)
### Online Status / Heartbeat System (P1 - FIXED)
- **Original Bug**: User wurden als online angezeigt obwohl sie offline waren (kein Heartbeat, stale Einträge). Neue User manchmal nicht sichtbar. Profil-Löschung nur in localStorage statt Backend.
- **Fix**: Heartbeat-System (POST /heartbeat alle 20s), Stale-User-Cleanup (>45s), Backend Profile-Delete (DELETE /profiles/{id}), Bot-Profile (isBot=true immer sichtbar)
- **Verification**: 100% Backend (16/16), 100% Frontend

### Arena SSE Fix (P0 - FIXED)
- **Original Bug**: Arena SSE-Events kamen NIE an — `eventSource.addEventListener('arena_positions_updated')` funktioniert nur mit NAMED SSE-Events (`event:` Prefix), aber das Backend sendet UNNAMED Events (nur `data:` Zeilen)
- **Root Cause**: Falsches SSE-Listener-Pattern in Arena.jsx — `addEventListener` statt `onmessage`
- **Fix**: Umstellung auf `DiceService.connectToSSE()` mit `onmessage`-Handler (gleiche Methode wie Reise.jsx)
- **Verification**: 100% Backend (21/21), 100% Frontend — alle Tests bestanden

### Arena Unique ID Bug (P0 - FIXED)
- **Original Bug**: Wenn derselbe Gegner mehrfach zur Arena hinzugefügt wurde, verhielten sie sich als eine Einheit (teilten HP/Status) weil sie dieselbe ID hatten
- **Root Cause**: Frontend sendete die Bibliotheks-Gegner-ID mit zum Backend, sodass alle Instanzen dieselbe ID bekamen
- **Fix**: In `Arena.jsx` `addToArena()` wird jetzt die `id` aus dem Payload entfernt (`const { id, ...enemyWithoutId } = enemy`), sodass das Backend für jede Instanz eine neue UUID generiert
- **Verification**: Alle Tests bestanden - Backend 100% (8/8), Frontend 100%

### Dec 5, 2026
- **FIXED**: SSE Echtzeit-Infrastruktur komplett neugeschrieben
  - Backend: Queue(maxsize=50) verhindert Memory-Leaks, request.is_disconnected() erkennt tote Clients, 15s Ping, Drop-Oldest bei Overflow, Initial-Event für sofortigen Proxy-Flush
  - Frontend: SSEManager mit 10s Health-Check (erkennt stuck CONNECTING), Listener-Snapshot-Iteration, _reconnected Event für State-Refetch nach Reconnect
  - X-Accel-Buffering: no Header für Reverse-Proxies
  - Deprecated connectToSSE entfernt
- **FIXED**: Kritischer Render-Loop in DiceRoller.jsx (handleTabSaveRegistration nicht memoized → Endlos-Render → "App reagiert nicht")
  - Fix: useCallback(..., []) wrapping

### Jul 18, 2026
- **IMPLEMENTED**: Hunt Bar (Jagdwert / Schwellenwert) — Saurons Blick Mechanik
  - Jagd-Token (links) + Schwellen-Token (rechts) mit originalen Token-Bildern
  - Zahlenwerte im Pergament-Feld der Tokens, DM editierbar (onBlur), Spieler read-only
  - SSE-synchronisiert via `hunt_updated` Event
  - "Die Jagd ist eröffnet!" Alarm wenn Jagdwert >= Schwellenwert
  - Backend: `GET/PUT /api/sessions/{id}/hunt`
  - Platzierung: Zwischen Aktive Spieler und Tab-Reitern

### Apr 12, 2026
- **FIXED**: SSE Connectivity — Zentraler SSEManager ersetzt 5 separate EventSource-Verbindungen pro Client durch 1 gemeinsame Verbindung pro Session
  - Auto-Reconnect mit exponentiellem Backoff (1s, 2s, 4s, 8s, max 15s)
  - Alle Komponenten (DiceRoller, ActiveUsers, Arena, Reise, PlayerRadio) nutzen `sseManager.subscribe()`
  - Listener-Management mit Unsubscribe-Pattern
- **FIXED**: Wiki-Bilder Persistenz — Bilder als Base64 in MongoDB gespeichert, Dateisystem nur als Cache
  - Automatischer Backfill für bestehende Bilder beim Laden
  - Fallback: Wenn Datei auf Disk fehlt → aus MongoDB laden und wiederherstellen
- **IMPROVED**: Wiki-Upload — Client-seitige Bildkomprimierung (>2MB) und Chunked-Upload für mehrere Bilder
  - Backend: `POST /api/wiki/documents/{id}/pages` zum Zusammenführen von Seiten
- **IMPLEMENTED**: Radio Schnellzugriff — Gespeicherte Tracks mit `GET/POST/DELETE /api/sessions/{id}/music/tracks`
- **IMPLEMENTED**: DM Charakterbogen-Dropdown — Alle Spieler-Profile auswählbar
- **FIXED**: Bibliothek Editor — Attributsstufe-Diamant Layout (Overflow + Rahmenbreite)

### Apr 11, 2026 (Session 2)
- **IMPLEMENTED**: Synchronized YouTube Music Player — full SSE sync between DM and players
  - Backend: `PUT /api/sessions/{id}/music` broadcasts `music_state` via SSE
  - DM: Full playback controls (URL input, play/pause, seek, volume)
  - Player: "ZWERG RADIO" — dwarven-styled radio with volume slider, mute button, track name display
  - Design: Copper/bronze tones, metallic rivets, rune-style header, scan-line display
  - Browser autoplay policy handled via "Empfang aktivieren" button
  - **Verified**: 100% backend (9/9 tests), 100% frontend tests pass

## Backlog
### P0
- (None currently)

### P1
- Fix character profiles loading bug (S2PlayerProfiles.jsx) - recurring issue

### P2
- Combat flow mechanics (initiative, turn order, attacks, damage)
- Drag & Drop hero positioning in Arena
- Pearl click functionality (separate action from day navigation - TBD)

### P3
- Event name editing (inline edit of event tab name)
- Export/Import to include session_events collection

## Changelog
### Apr 11, 2026
- **FIXED**: Arena unique ID bug - each enemy instance now gets a unique UUID
- **FIXED**: Player badge duplication bug (linked to unique ID issue)
- **REFACTORED**: Arena.jsx (1438 lines → 6 sub-components in /components/arena/)
  - ArenaPhaseIndicator.jsx (72 lines) - Three-phase traffic light
  - ArenaCombatGrid.jsx (155 lines) - Combat table with 5 columns
  - ArenaEnemyDetail.jsx (165 lines) - Enemy editor panel
  - ArenaLibrary.jsx (133 lines) - Enemy/NPC library view
  - ArenaModals.jsx (189 lines) - All modal dialogs
  - ArenaPlayerEffect.jsx (127 lines) - Player special effects
  - Arena.jsx (450 lines) - Main container with state/SSE
- **REFACTORED**: Reise.jsx (1573 lines → 5 sub-components in /components/reise/)
  - ReisePearlChain.jsx (290 lines) - Day tracker with ruby gem
  - ReiseRollen.jsx (120 lines) - Role assignment system
  - ReisendeBadges.jsx (110 lines) - Exhaustion display
  - ReiseEreignisse.jsx (290 lines) - W6/W12 event roller
  - Reisetagebuch.jsx (70 lines) - Travel diary
  - Reise.jsx (300 lines) - Main container with state/SSE
- **CREATED**: /app/docs/STANDARDS.md - Development standards document
  - Unified Frontend Architecture pattern
  - Universal Input Persistence with debouncing
  - User-Identifikation (profile.id)
  - SSE-Event-Handling best practices
  - Component structure guidelines
  - ID-Generierung (Backend generates UUIDs)
  - MongoDB best practices

## 2026-12 Charakterbogen: Notizen + Inventar
- Notizen und geteiltes Inventar nebeneinander und exakt gleich groß (h-64 Pergament)
- Inventar blättert automatisch bei 8 Zeilen pro Seite; Bearbeiten nur der aktuellen Seite, Überlauf wandert auf die nächste Seite
- DM-Sperre/Entsperrung über Dialog (Nur dieser Charakter / Alle / Abbrechen), Echtzeit-Sync per SSE
- Bekannt: gleichzeitiges Bearbeiten durch zwei Spieler -> letzter Speichervorgang gewinnt

## 2026-12 Wesenszüge-Spalte (Charakterbogen)
- Neue Spalte rechts neben dem Charakterbogen: Einzigartige Merkmale, Vorteile, Belohnungen, Wunden, Makel
- Rot/Gold-Design mit goldenem Ornament-Rahmen (Cinzel-Font), Bearbeiten-Button unten
- Einträge vorerst nur Name, pro Charakter in `character_traits` (sessionId, profileId, traits{}) gespeichert
- GET/PUT /api/sessions/{sid}/traits/{profileId}, SSE `traits_updated`; Spieler (eigener Charakter) und DM (ausgewählter) dürfen bearbeiten
- Backlog: Einträge später aus einer Datenbank (Katalog) auswählen
- 2026-12: Titel/Icons entfernt, Heldenname-Eingabe oben (PUT /traits/{pid}/name, SSE hero_name_updated), Spalte einklappbar über mittigen Toggle (localStorage traitsOpen)

## 2026-12 Bibliothek (DM-only Reiter)
- Neuer Reiter „Bibliothek“ hinter „Die Story“, nur für DM sichtbar (Library.jsx)
- Fünf Kategorie-Kacheln: Wikipedia, Charaktere, Heldenbogen, Besondere Gegenstände, Dateien; Klick öffnet Fenster (Dialog), Inhalte folgen
- 2026-12: Bibliothek > Wikipedia: Einträge (Name + Text), Hinzufügen-Button, Namensliste mit Suche, Eintrag öffnen/bearbeiten/löschen. Collection `library_wiki`, Endpoints /api/sessions/{sid}/library/wiki (GET/POST/PUT/DELETE)
- 2026-12: Wiki-Varianten (Spielleiter `content` / öffentlich `publicContent`) per Toggle im Eintrag; Verlinkung `_[Anzeigetext/[Artikel]` mit Autovervollständigung, klickbare Links, tote Links gestrichelt. Backlog: Ort für öffentliche Ansicht der Spieler
- 2026-12: Umbenennen passt alle Links (_[x/[Alt]] -> Neu) in beiden Varianten an; Rückverweise 'Verlinkt von' mit Varianten-Punkten
- Learning: kein 'eslint-disable-line react-hooks/...' verwenden — Regel im Projekt nicht definiert, bricht Dev-Overlay
- 2026-12: Bibliothek > Charaktere: Unterreiter Gönner (leer), NPCs, Feinde. NPCs/Feinde ersetzen die Eventbibliothek (gleiche EnemyBadge-Karten, Hinzufügen/Bearbeiten/Löschmodus/Suche, Daten weiter via /api/sessions/{sid}/arena/enemies). Eventbibliothek, „Zur Bibliothek“, ArenaLibrary.jsx und ungenutztes ArenaEnemyCard.jsx gelöscht. Kampf-Modal zieht Vorlagen aus der neuen Bibliothek.
- 2026-12: Gönner = Wiki-Eintrag (kind=patron) + „Besondere Fähigkeit“ in Bibliothek › Charaktere › Gönner. Porträt-Klick (DM): Gönner wählen (session.activePatronId) + Bild hochladen. Name unter Porträt, Tooltip zeigt Fähigkeit. SSE patron_updated.
- 2026-12: Bibliothek › Dateien: Emergent Object Storage (services/storage_service.py, collection library_files, Soft-Delete). Porträt-Uploads landen dort (source=patron), eigener Upload/Vorschau/Löschen. Legacy base64-Porträt wird weiterhin ausgeliefert.
- 2026-12: Bibliothek › Heldenbogen: Wiki-Einträge (kind=hero) in 5 Unterreitern (category). Vorteile mit Kultur-Tag (allgemein oder Kultur-Key aus constants/cultures.js, auch vom Helden-Editor genutzt). Sidebar im Charakterbogen wählt Einträge nur noch aus der Bibliothek; Vorteile gefiltert nach Allgemein + Kultur des Spielers. Umbenennen eines Heldenbogen-Eintrags aktualisiert Spieler-Sidebars. Offen: Verhalten beim Löschen eines Eintrags (bleibt aktuell beim Spieler stehen).
- 2026-12: Bibliothek › Besondere Gegenstände: Tabelle (Name, Fundort, Bezugsperson, mehrere Eigenschaften, Träger), collection library_items. Anlegen erzeugt leeren Wiki-Eintrag '<Name> (Besonderer Gegenstand)'; Umbenennen benennt Wiki-Eintrag + Links mit um; Löschen behält Wiki-Eintrag; Duplikate -> 409
- 2026-12: Dateien: automatische Namen Funktion + fortlaufende Nummer (Gönner-Porträt / Bibliothek-Upload / Regelwiki-Bild, counters in file_counters), Umbenennen + Löschen; Regelwiki-Seiten erscheinen mit (Löschen entfernt Seite aus Regelwerk)
- 2026-12: Würfeltool 3. Modus 'Los' (Protokoll-Los): Server lost unter frischen Online-Usern (Heartbeat ≤45s) + Bots, nie 2x hintereinander (lastProtocolWriterId, atomar), SSE protocol_draw → synchronisierte Namens-Animation (~2,6s) bei allen
- 2026-12: Protokoll-Los nur für DM (UI + Backend 403), Texte 'Wer darf heute Protokoll schreiben?' / 'Danke, dass du heute das Protokoll schreibst.', Statistik letzte 30 (collection protocol_draws, GET /protocol-draw/stats)
- 2026-12: Porträt: kein Text ohne Gönner; Tooltip am Gemeinschaftswert (Hoffnungspunkte/Gönner-Fähigkeiten)
- 2026-12 PROD-FIX (OOM 2Gi): Regelwiki-Bilder aus Mongo-base64 in Object Storage migriert (Startup-Task migrate_all_wiki_images + lazy migrate_page), /wiki/documents ohne Bilddaten, Bilder & Bibliotheksdateien gestreamt, Export ohne Bild-Bytes (storage_path-Referenzen), Import lädt Legacy-base64 in Storage. Offen: Storage-Objekte werden beim Löschen nicht entfernt (Waisen).
