# 53 — Form Builder State Management & Recovery

**Prompt**: 053 — Visual Drag-and-Drop Form Builder

---

## 1. Bounded Undo/Redo History

- `VisualFormBuilderView` maintains `historyPast` and `historyFuture` capped at `MAX_HISTORY = 40` immutable `BuilderSnapshot` entries.
- Any structural or property mutation (`commitChange`) pushes the previous snapshot onto `historyPast` and clears `historyFuture`.
- Keyboard shortcuts `Cmd/Ctrl+Z` (Undo) and `Cmd/Ctrl+Shift+Z` (Redo) are supported outside text inputs.

## 2. Debounced Autosave & Conflict Recovery

- Changes mark `saveStatus = 'dirty'` and schedule a `1200ms` debounced save (`saveDraftNow`).
- Explicit `Save` button flushes immediately.
- On `409 Conflict` (concurrent edit detected via `lockVersion`), `saveStatus` transitions to `'conflict'` and displays a **Reload Latest** banner so unsaved edits are not silently overwritten.
- On network/server error, `saveStatus` transitions to `'error'` with a one-click **Retry** action.
