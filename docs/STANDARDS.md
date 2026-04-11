# Entwicklungsstandards - Wiki DM Studio

Dieses Dokument enthält verbindliche Architektur- und Entwicklungsstandards für das Projekt.

---

## 1. Unified Frontend Architecture

**Problem:** Getrennte DM-View und Player-View führen zu massiven SSE-Synchronisationsproblemen. Clients haben unterschiedliche States, was zu Desyncs führt.

**Lösung:** Eine einzige View mit conditional rendering basierend auf der Benutzerrolle.

### Prinzipien:

```jsx
// ❌ FALSCH - Getrennte Komponenten
{isDM ? <DMArenaView /> : <PlayerArenaView />}

// ✅ RICHTIG - Unified View mit Conditional Rendering
const Arena = ({ sessionData }) => {
  const isDM = sessionData?.role === 'dm';
  
  return (
    <div>
      {/* Gemeinsamer State, gemeinsames Rendering */}
      <CombatGrid 
        positions={combatPositions}
        canEdit={isDM}
        onPositionChange={isDM ? handleDMPositionChange : handlePlayerPositionChange}
      />
      
      {/* DM-only Features */}
      {isDM && <EnemyLibrary />}
      
      {/* Player-only Features */}
      {!isDM && <PlayerEffectDisplay />}
    </div>
  );
};
```

### Vorteile:
- Alle Clients teilen denselben State-Baum
- SSE-Updates wirken identisch auf alle Clients
- Keine State-Divergenz zwischen Views
- Einfacheres Debugging

---

## 2. Universal Input Persistence

**Problem:** Nicht alle Gameplay-relevanten Inputs werden persistent gespeichert. Bei Refresh oder Client-Wechsel gehen Daten verloren.

**Lösung:** ALLE benutzerveränderbaren Felder müssen in der Datenbank persistiert werden.

### Prinzipien:

```jsx
// ❌ FALSCH - Nur lokaler State
const [notes, setNotes] = useState('');

// ✅ RICHTIG - Persistiert mit Debouncing
const [notes, setNotes] = useState('');
const debouncedSave = useMemo(
  () => debounce((value) => saveToBackend(value), 500),
  []
);

const handleChange = (e) => {
  setNotes(e.target.value);
  debouncedSave(e.target.value);
};
```

### Debouncing-Regeln:
- **Text-Inputs:** 300-500ms Debounce
- **Dropdowns/Toggles:** Sofort speichern (kein Debounce)
- **Slider/Range:** 200ms Debounce
- **Position-Changes:** Sofort speichern (kritisch für Sync)

### Implementierungsmuster:

```jsx
// Utility Hook für persistierte Inputs
const usePersistentInput = (initialValue, saveFunction, debounceMs = 500) => {
  const [value, setValue] = useState(initialValue);
  
  const debouncedSave = useMemo(
    () => debounce(saveFunction, debounceMs),
    [saveFunction, debounceMs]
  );
  
  const handleChange = useCallback((newValue) => {
    setValue(newValue);
    debouncedSave(newValue);
  }, [debouncedSave]);
  
  // Cleanup
  useEffect(() => {
    return () => debouncedSave.cancel?.();
  }, [debouncedSave]);
  
  return [value, handleChange, setValue];
};
```

---

## 3. User-Identifikation

**Standard:** Die `id` aus dem `profiles`-Array ist die primäre Kennung für Benutzer.

### Richtige Zuordnung:

```javascript
// ❌ FALSCH
const player = session.players.find(p => p.name === playerName);

// ✅ RICHTIG
const player = session.profiles.find(p => p.id === profileId);
```

### Datenquellen:
- `sessionData.profiles` → Array aller Spielerprofile
- `profile.id` → Eindeutige Benutzer-ID
- `profile.ingameName` → Anzeigename im Spiel
- `profile.realName` → Echter Name (optional)

---

## 4. SSE-Event-Handling

### Prinzipien:

```jsx
// ✅ RICHTIG - Duplikat-Prüfung bei State-Updates
eventSource.addEventListener('entity_added', (event) => {
  const data = JSON.parse(event.data);
  setEntities((prev) => {
    // Prüfe ob bereits vorhanden
    if (prev.find(e => e.id === data.entity.id)) return prev;
    return [...prev, data.entity];
  });
});

// ✅ RICHTIG - Replace statt Append für Updates
eventSource.addEventListener('entity_updated', (event) => {
  const data = JSON.parse(event.data);
  setEntities((prev) => prev.map(e => 
    e.id === data.entity.id ? data.entity : e
  ));
});
```

### SSE-Cleanup:
```jsx
useEffect(() => {
  const eventSource = new EventSource(url);
  
  // ... event listeners
  
  return () => {
    eventSource.close(); // WICHTIG: Immer schließen!
  };
}, [sessionId]);
```

---

## 5. Komponenten-Struktur

### Dateistruktur für große Features:

```
/components
  /arena                    # Feature-Ordner
    Arena.jsx               # Haupt-Container (State + SSE)
    ArenaCombatGrid.jsx     # Kampftabelle
    ArenaPhaseIndicator.jsx # Status-Ampel
    ArenaEnemyDetail.jsx    # Gegner-Editor
    ArenaLibrary.jsx        # Bibliotheks-View
    ArenaModals.jsx         # Modals
    index.js                # Re-exports
```

### Komponenten-Größe:
- **Max 200 Zeilen** pro Komponente (Ziel: <100)
- Wenn größer → aufteilen in Sub-Komponenten
- State-Management im Container, Rendering in Children

---

## 6. ID-Generierung

### Prinzip: Backend generiert IDs

```jsx
// ❌ FALSCH - Frontend sendet ID
const newEnemy = { id: enemy.id, ...enemyData };
await api.addEnemy(newEnemy);

// ✅ RICHTIG - Backend generiert UUID
const { id, ...enemyDataWithoutId } = enemy;
const newEnemy = { 
  originalId: id,  // Referenz zur Vorlage
  ...enemyDataWithoutId 
};
const created = await api.addEnemy(newEnemy);
// created.id ist vom Backend generierte UUID
```

---

## 7. MongoDB Best Practices

### ObjectId-Handling:
```python
# ❌ FALSCH - _id im Response
return doc

# ✅ RICHTIG - _id ausschließen
doc.pop('_id', None)
return doc
```

### DateTime:
```python
# ❌ FALSCH
datetime.utcnow()

# ✅ RICHTIG
datetime.now(timezone.utc)
```

---

*Letzte Aktualisierung: April 2026*
