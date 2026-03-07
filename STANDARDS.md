# Interne Standards & Referenz — Wiki DM Studio

Dieses Dokument definiert die technischen Standards fuer Echtzeit-Synchronisation,
Datenmigration und persistente Datenspeicherung. Es dient als verbindliche Referenz
fuer alle zukuenftigen Aenderungen am Code.

---

## 1. Echtzeit-Synchronisation (SSE)

### Technologie
- Server-Sent Events (SSE) ueber FastAPI
- Service: `/app/backend/services/sse_service.py`
- Route: `/app/backend/routes/sse_routes.py`

### Verbindung
- Endpoint: `GET /api/sse/session/{sessionId}`
- Frontend oeffnet eine persistente EventSource-Verbindung pro Session
- Jeder Client erhaelt alle Events seiner Session

### Broadcast-Muster (Backend)
Jede schreibende Operation, die den State fuer andere User veraendert,
MUSS ein SSE-Event senden:

```python
from services.sse_service import sse_service

await sse_service.broadcast_to_session(session_id, {
    "type": "event_name",
    "data": { ... }  # NUR JSON-serialisierbare Werte (kein datetime, kein ObjectId)
})
```

WICHTIG: Vor dem Broadcast muessen alle Werte serialisiert werden:
- `datetime` -> `.isoformat()`
- `ObjectId` -> `str()`
- MongoDB-Dokumente -> `_id` entfernen

### Listener-Muster (Frontend)
Jede Komponente, die SSE empfaengt, oeffnet die Verbindung in einem
`useEffect` mit Cleanup:

```javascript
useEffect(() => {
    const url = `${process.env.REACT_APP_BACKEND_URL}/api/sse/session/${sessionId}`;
    const eventSource = new EventSource(url);

    eventSource.addEventListener('event_name', (event) => {
        const data = JSON.parse(event.data);
        // State aktualisieren
    });

    return () => eventSource.close();
}, [sessionId]);
```

### Registrierte SSE-Events

| Event-Name                | Ausloeser                          | Datei (Backend)        | Listener (Frontend)         |
|---------------------------|-------------------------------------|------------------------|-----------------------------|
| `arena_positions_updated` | Positionen gespeichert              | session_routes.py:912  | Arena.jsx:282               |
| `arena_enemy_added`       | Aktiver Gegner/NPC zur Arena        | session_routes.py:821  | Arena.jsx:293               |
| `arena_enemy_removed`     | Aktiver Gegner/NPC aus Arena        | session_routes.py:877  | Arena.jsx:308               |
| `arena_enemy_updated`     | Aktiver Gegner/NPC aktualisiert     | session_routes.py:861  | Arena.jsx:319               |
| `arena_combat_closed`     | Kampf archiviert                    | session_routes.py:752  | Arena.jsx:330               |
| `arena_combat_reset`      | Kampfvorbereitung zurueckgesetzt    | session_routes.py:703  | Arena.jsx:345               |
| `dice_roll`               | Neuer Wuerfelwurf                   | dice_routes.py:67      | diceService.js:42           |
| `dice_roll_secret`        | Geheimer DM-Wurf                    | dice_routes.py:74      | diceService.js:42           |
| `logbook_updated`         | Logbuch-Eintrag erstellt/geaendert  | logbook_routes.py:29   | (ueber DiceRoller-Refresh)  |
| `logbook_deleted`         | Logbuch-Eintrag geloescht           | logbook_routes.py:94   | (ueber DiceRoller-Refresh)  |

### Checkliste fuer neue SSE-Events
1. Backend: `sse_service.broadcast_to_session()` nach der DB-Operation aufrufen
2. Alle Werte im Payload serialisieren (datetime, ObjectId)
3. Frontend: `eventSource.addEventListener()` im zustaendigen useEffect registrieren
4. Dieses Dokument aktualisieren

---

## 2. Datenmigration (Session Import/Export)

### Mechanismus
- Export: `GET /api/sessions/{sessionId}/export` -> JSON-Datei
- Import: `POST /api/sessions/{sessionId}/import` <- JSON-Datei
- Rueckgaengig: `POST /api/sessions/{sessionId}/import/undo`

### Dreistufiger Import-Prozess
1. **Archivieren**: Bestehende Daten der Session werden mit `archivedBatchId`
   markiert und die `sessionId` umbenannt (Sicherungskopie)
2. **Importieren**: Neue Daten werden mit `importBatchId` eingefuegt
3. **Rueckgaengig**: Import-Daten mit `importBatchId` loeschen,
   archivierte Daten wiederherstellen (sessionId zuruecksetzen)

### Betroffene Datentypen

| #  | Datentyp                      | Export-Key          | Collection                 | Scope     |
|----|-------------------------------|---------------------|----------------------------|-----------|
| 1  | Session (Charaktere/Profile)  | `session`           | `sessions`                 | Session   |
| 2  | Charakterbogen Overlay        | `overlays`          | `character_overlay`        | Session   |
| 3  | Eigene Notizen                | `notes`             | `character_notes`          | Session   |
| 4  | Logbuch-Eintraege             | `logbookEntries`    | `logbook_entries`          | Session   |
| 5  | Die Story (DM)                | `story`             | `stories`                  | Session   |
| 6  | Arena-Bibliothek (Gegner)     | `arenaEnemies`      | `arena_enemies`            | Session   |
| 7  | Arena aktive Gegner/NPCs      | `arenaActiveEnemies`| `arena_active_enemies`     | Session   |
| 8  | Arena Kampfstatus             | `arenaCombatStatus` | `arena_combat_status`      | Session   |
| 9  | Arena Archive (verg. Events)  | `arenaArchives`     | `arena_archives`           | Session   |
| 10 | Wiki Themen                   | `wikiTopics`        | `wiki_topics`              | Global    |
| 11 | Wiki Artikel                  | `wikiArticles`      | `wiki_articles`            | Global    |
| 12 | Wiki Regelwerke (mit Bildern) | `wikiDocuments`     | `wiki_documents`           | Global    |

### Scope-Unterscheidung
- **Session**: Daten gehoeren zu einer bestimmten Session (`sessionId`).
  Werden bei Import archiviert/ersetzt.
- **Global**: Wiki-Daten sind sessionuebergreifend. Werden per Upsert
  eingefuegt (bestehende bleiben, neue werden hinzugefuegt).

### Bilder im Export
Wiki-Regelwerke enthalten JPG-Seiten. Diese werden als Base64-String
im Feld `image_data` pro Seite im Export kodiert. Beim Import werden
die Bilder nach `/app/backend/uploads/wiki/images/` zurueckgeschrieben.

### Checkliste fuer neue exportierbare Daten
1. **Export**: Collection in der Export-Funktion abfragen, serialisieren, zum Payload hinzufuegen
2. **Import**: Daten aus Payload lesen, `importBatchId` setzen, in DB einfuegen
3. **Archivieren** (`_archive_current_data`): Bestehende Daten mit `archivedBatchId` markieren
4. **Wiederherstellen** (`_restore_archived`): Archivierte Daten zuruecksetzen
5. **Loeschen** (`_delete_imported`): Import-Daten mit `importBatchId` loeschen
6. **Counts**: Import-Zaehler in der Response aktualisieren
7. Dieses Dokument aktualisieren

---

## 3. Persistente Datenspeicherung

### Technologie
- MongoDB (async via Motor)
- Verbindung: `MONGO_URL` aus `/app/backend/.env`
- Datenbankname: `DB_NAME` aus `/app/backend/.env`
- Dateien: Lokales Dateisystem unter `/app/backend/uploads/`

### MongoDB-Regeln
- **Kein `_id` in Responses**: Immer `{"_id": 0}` in Projektionen oder
  `doc.pop("_id", None)` vor der Rueckgabe
- **Eigene IDs**: Jedes Dokument hat ein Feld `id` (UUID4 als String)
- **Timestamps**: `datetime.now(timezone.utc)` verwenden, bei Bedarf `.isoformat()` vor Speicherung
- **Session-Zuordnung**: Session-bezogene Daten haben immer ein Feld `sessionId`

### Alle Collections

| Collection                | Beschreibung                              | Primaerschluessel | Session-bezogen |
|---------------------------|-------------------------------------------|--------------------|-----------------|
| `sessions`                | Sessions mit Profiles, Passwort, DM-Name  | `id`               | Ja              |
| `character_overlay`       | Overlay-Werte des Charakterbogens         | `id`               | Ja              |
| `character_notes`         | Eigene Notizen der Spieler                | `id`               | Ja              |
| `character_field_mapping`  | PDF-Feld-Zuordnungen                     | `id`               | Ja              |
| `logbook_entries`         | Logbuch-Eintraege                         | `id`               | Ja              |
| `stories`                 | DM Story-Text                             | `id`               | Ja              |
| `dice_rolls`              | Wuerfelwurf-Historie                      | `id`               | Ja              |
| `arena_enemies`           | Gegner/NPC-Bibliothek                     | `id`               | Ja              |
| `arena_active_enemies`    | Aktuell in Arena platzierte Gegner/NPCs   | `id`               | Ja              |
| `arena_combat_status`     | Kampfstatus (aktiv/inaktiv, Event-Name)   | `sessionId`        | Ja              |
| `arena_combat_positions`  | Positionen der Helden/NPCs im Kampf       | `sessionId`        | Ja              |
| `arena_archives`          | Archivierte/abgeschlossene Kaempfe        | `id`               | Ja              |
| `session_imports`         | Import-Historie (Batch-IDs)               | `id`               | Ja              |
| `session_archives`        | Archivierte Session-Snapshots             | `id`               | Ja              |
| `wiki_topics`             | Themen im Regel-Wiki                      | `id`               | Nein (Global)   |
| `wiki_articles`           | Artikel im Regel-Wiki                     | `id`               | Nein (Global)   |
| `wiki_documents`          | Regelwerke mit Bild-Seiten                | `id`               | Nein (Global)   |
| `wiki_rules`              | (Legacy) Regel-Eintraege                  | `id`               | Nein (Global)   |

### Datei-Speicherung
| Pfad                                    | Inhalt                        |
|-----------------------------------------|-------------------------------|
| `/app/backend/uploads/wiki/images/`     | JPG-Seiten der Regelwerke     |
| `/app/frontend/public/img/`             | Statische UI-Bilder (Arena)   |

### `creatureType`-Feld (arena_enemies, arena_active_enemies)
- `"enemy"` (Standard/Default): Feindliche Kreatur. Erzeugt eine Zeile in der Arena-Tabelle.
- `"npc"`: Freundlicher NPC. Wird wie ein Spieler positioniert (Drag & Drop in Zellen).
  Alte Eintraege ohne Feld werden als `"enemy"` behandelt.

---

## 4. Rollen und Berechtigungen

| Rolle    | Beschreibung                                                    |
|----------|-----------------------------------------------------------------|
| `dm`     | Spielleiter. Voller Zugriff auf alle Funktionen.                |
| `player` | Spieler. Lese-Zugriff auf Wiki. Eigene Position in Arena.       |

Die Rolle wird beim Session-Beitritt festgelegt und im `sessionData`-Objekt
im Frontend gespeichert.

---

## 5. User-Identifikation (WICHTIG)

### Datenstruktur
Jeder User (Spieler oder DM) hat ein **Profil** in der Session:

```javascript
// Profil-Struktur (in session.profiles[])
{
  id: "uuid-string",          // PRIMAERER IDENTIFIER - verwenden fuer alle Zuordnungen
  ingameName: "Aragorn",      // Anzeigename im Spiel
  role: "player" | "dm",      // Rolle in der Session
  culture: "Duenedain",       // Kultur (nur Spieler)
  ...
}
```

### Identifikation im Frontend

**REGEL**: Zur Identifikation eines Users IMMER die `profile.id` verwenden,
NIEMALS andere Felder wie `odooUserId` oder externe IDs.

**Problem**: Die `sessionData.playerId` wird beim Login gesetzt, kann aber
in manchen Faellen fehlen oder nicht mit dem Profil uebereinstimmen.

**Loesung**: Wenn eine zuverlaessige Identifikation benoetigt wird:

```javascript
// RICHTIG: Profil ueber ingameName finden, dann dessen ID verwenden
const profiles = sessionData?.backendSession?.profiles || [];
const playerProfiles = profiles.filter(p => p.role === 'player');

// Finde das aktuelle Spielerprofil ueber den Namen (zuverlaessig)
const currentPlayerProfile = !isDM 
  ? playerProfiles.find(p => p.ingameName === currentPlayerName)
  : null;
const effectivePlayerId = currentPlayerProfile?.id || sessionData?.playerId;

// FALSCH: Direkt sessionData.odooUserId oder andere externe IDs verwenden
// const playerId = sessionData?.odooUserId; // NICHT VERWENDEN
```

### Spielernamen abrufen

```javascript
// Funktion zum Abrufen eines Spielernamens anhand der Profil-ID
const getPlayerName = (profileId) => {
  if (!profileId) return null;
  const profile = playerProfiles.find(p => String(p.id) === String(profileId));
  return profile?.ingameName || null;
};
```

### Checkliste fuer User-bezogene Features
1. **Profil-ID verwenden**: Speichere und vergleiche immer `profile.id`, nicht externe IDs
2. **Namen ueber Profil abrufen**: `getPlayerName(profileId)` statt hartcodierte Strings
3. **DM ausschliessen**: Bei Spieler-Features pruefen: `if (isDM) return;`
4. **Nur Spieler-Profile filtern**: `profiles.filter(p => p.role === 'player')`
5. **String-Vergleich**: IDs immer als String vergleichen: `String(p.id) === String(profileId)`

---

## 6. API-Konventionen

- Alle Backend-Routen sind unter `/api` erreichbar (Kubernetes Ingress)
- Frontend verwendet `process.env.REACT_APP_BACKEND_URL` als Basis-URL
- SSE-Verbindungen: `GET /api/sse/session/{sessionId}`
- REST-Endpunkte folgen dem Muster: `/api/{resource}/{id}/{sub-resource}`
- Antworten enthalten nie `_id` (MongoDB-intern)
- Fehler: HTTP-Statuscodes + `{ "detail": "Fehlermeldung" }`
