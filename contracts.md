# Der Eine Ring - Würfeltool API Contracts

## API Endpoints

### 1. POST /api/dice/roll
**Purpose**: Würfelt basierend auf der Konfiguration und gibt Ergebnis zurück

**Request Body**:
```json
{
  "numD6": number,         // Anzahl W6-Würfel (0-12)
  "isPreferred": boolean,  // Bevorzugter Wurf (2 W12, höhere nehmen)
  "isDisadvantaged": boolean, // Benachteiligter Wurf (2 W12, niedrigere nehmen)
  "isDesperate": boolean,  // Verzweifelt (rote Hintergrundfarbe bei W12=0)
  "isExhausted": boolean   // Erschöpft (nur W6 >3 zählen)
}
```

**Response**:
```json
{
  "id": "string",                    // Eindeutige Roll-ID
  "w12Rolls": [number],              // Alle geworfenen W12 (1-2 Werte)
  "w12Final": number,                // Finaler W12-Wert (0-11)
  "w12Ignored": [number] | null,     // Ignorierte W12-Werte (bei preferred/disadvantaged)
  "d6Rolls": [number],               // Alle geworfenen W6-Werte
  "d6Final": [number],               // Für Endergebnis verwendete W6-Werte
  "d6Ignored": [number] | null,      // Ignorierte W6-Werte (bei exhausted)
  "qualityLevel": number,            // Anzahl der 6en in d6Final
  "total": number,                   // w12Final + Summe d6Final
  "isCritical": boolean,             // true wenn w12Final > 9
  "timestamp": "ISO string",         // Zeitstempel des Wurfs
  "config": object                   // Verwendete Konfiguration
}
```

### 2. GET /api/dice/history
**Purpose**: Holt die letzten 3 Würfelwürfe

**Response**:
```json
[
  {
    // Same structure as roll response
  }
]
```

## Backend Implementation

### Models
- **DiceRoll**: MongoDB Dokument für Würfelwurf-Persistierung
- Felder: id, w12Rolls, w12Final, d6Rolls, d6Final, qualityLevel, total, isCritical, timestamp, config

### Business Logic
- **Dice Rolling Service**: Implementiert echte Zufallslogik
- **W12 Roll**: Math.floor(Math.random() * 12) // 0-11
- **W6 Roll**: Math.floor(Math.random() * 6) + 1 // 1-6
- **Preferred/Disadvantaged**: 2 W12 würfeln, entsprechenden auswählen
- **Exhausted**: W6 ≤ 3 ignorieren
- **Quality Level**: Anzahl 6en in gültigen W6-Würfen
- **Critical**: W12 > 9

## Frontend Integration

### Mock Data Replacement
- Ersetze `mockRoll()` Aufruf durch API-Call zu `/api/dice/roll`
- Ersetze lokale History durch API-Call zu `/api/dice/history`
- Fehlerbehandlung für API-Aufrufe hinzufügen
- Loading States während API-Calls

### State Management
- `currentResult` aus API Response setzen
- `history` aus API Response laden beim Komponenten-Mount
- Nach jedem Wurf History aktualisieren

## Implementation Notes
- Backend validiert Eingabewerte (numD6: 0-12, mutual exclusion von preferred/disadvantaged)
- MongoDB speichert maximal die letzten 50 Würfe (automatische Bereinigung)
- Frontend zeigt nur die letzten 3 Würfe in der History an