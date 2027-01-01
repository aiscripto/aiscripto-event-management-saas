# 53 — Visual Drag-and-Drop Form Builder

**Prompt**: 053 — Visual Drag-and-Drop Form Builder (Batch 06, Phase 11)  
**Routes**: `/forms` ([FormsListView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/FormsListView.tsx)), `/forms/[formId]/builder` ([VisualFormBuilderView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/VisualFormBuilderView.tsx))

---

## 1. Builder Architecture

- **Field Registry ([form-registry.ts](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/lib/form-registry.ts))**: Mirrors the 29 authoritative backend `FORM_FIELD_TYPES` across 6 searchable categories (`Basic Fields`, `Contact Fields`, `Choice Fields`, `Date & Time`, `Advanced Fields`, `Layout Elements`).
- **Three-Pane Studio**:
  1. **Left**: Searchable draggable & click-to-add Field Library.
  2. **Center**: Editable Form Canvas with Page tabs (`+ Add Page`), Section blocks (`+ Add Section`), drag-and-drop field placement & reordering, active selection highlighting, and keyboard-accessible Move Up / Move Down / Duplicate / Delete buttons.
  3. **Right**: Context-sensitive Inspector for Field Settings (label, section assignment, required, hidden default, PII classification, options), Section/Page Settings, or Form Settings.
- **Top Toolbar**: Form title input, live status/lock-version badge, Save Status (`Saved`, `Unsaved changes`, `Saving...`, `Retry Save`), Undo/Redo (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`), Preview mode toggle, explicit Save, and Publish.
