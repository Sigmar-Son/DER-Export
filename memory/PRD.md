# Wiki DM Studio - Product Requirements Document

## Original Problem Statement
A tabletop RPG (D&D/Midgard-style) session management tool for Dungeon Masters and Players. The app manages sessions, character profiles, dice rolling, combat arenas, story writing, logbooks, and a rules wiki. The language is German.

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
- W6 dice system with conditions (Bevorzugt, Benachteiligt, Verzweifelt, Erschopft)
- Secret rolls for DM
- Roll history per session

### Character Sheets
- Player profiles with editable overlay values
- DM can view any player's character sheet (read-only)

### Logbook
- Session logbook entries by DM and players
- Auto-save on tab switch

### Arena (Event Tab)
- Enemy badge system (create, edit, deploy to combat)
- Grid-based arena with hero positioning
- Header artwork image
- **Needs refactoring**: Arena.jsx is 1400+ lines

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
- `arena_enemies`, `arena_active_enemies`, `arena_combat_status`
- `wiki_topics`, `wiki_articles`, `wiki_documents`
- `dice_rolls`, `session_imports`

## What's Been Completed (Feb-Mar 2026)
- [x] Rules Wiki full CRUD (topics, articles, image galleries)
- [x] JPG viewer with fixed A4 sizing (non-scaling)
- [x] Wiki data integrated into session export/import (including base64 images)
- [x] Arena header artwork image
- [x] Arena Archives (vergangene Events) in Export/Import
- [x] DM21 Button Layout fix (Export/Import on first row, Undo smaller on second row)
- [x] **Arena Library Split**: Feindlich/Freundlich single-action toggle with creatureType field
- [x] **Normalized Badge Sizing**: Fixed 480px badge width, 540px Card frame, no screen scaling
- [x] **Badge Layout**: Attributsstufe diamond moved to right side next to Bearbeiten button, overflow fixed in edit mode
- [x] **Friendly NPCs in Arena**: NPCs behave like players (positionable by DM), teal badges, cell highlighting during placement
- [x] **EventHub**: New routing component for event types (Kampf/Reise)
- [x] **Event Tab Hover Dropdown**: DM sees "Neuer Kampf" / "Neue Reise" on hover
- [x] **Event Tab Click**: Shows active event or past events (chronological, newest first)
- [x] **eventType field**: Added to arena_combat_status, archives, and export/import
- [x] All testing passed (iteration_1: wiki/viewer, iteration_2: archives/layout, iteration_3: library split)

## Known Issues
- P0: Character profiles may not load for players joining a session (S2PlayerProfiles.jsx) - UNVERIFIED
- Minor: Two "Reisen" entries in sidebar (one legacy empty PDF document)
- Pending: Arena display scaling with screen size (arena combat view, not library)

## Backlog
- P1: Arena.jsx refactoring (1400+ lines -> smaller components)
- P2: Combat flow mechanics (initiative, attacks, damage)
- P3: Drag & Drop hero positioning in Arena
