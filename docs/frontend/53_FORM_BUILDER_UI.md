# 53 — Form Builder UI & Accessibility

**Prompt**: 053 — Visual Drag-and-Drop Form Builder

---

## 1. Design System & Shell Integration

- Integrated inside [WorkspaceShell.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/WorkspaceShell.tsx) (`/forms` and `/forms/[formId]/builder` routes, linked from `Form Studio` in `Platform Workspace`).
- Uses AIScripto slate/blue tokens (`bg-white`, `border-slate-200`, `rounded-xl`, `bg-blue-600`).

## 2. Keyboard & Responsive Support

- Every draggable field in the left library can also be inserted via click/keyboard `Enter`/`Space`.
- Every canvas field exposes accessible `aria-label` buttons (`Move ... up`, `Move ... down`, `Duplicate ...`, `Delete ...`) as keyboard alternatives to drag-and-drop.
- Responsive 12-column grid (`lg:grid-cols-12`) stacks cleanly on tablet/mobile viewports.
