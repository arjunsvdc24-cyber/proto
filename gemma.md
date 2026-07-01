# 🚀 Master Build Plan (Rev 3.0): Contextual Ticket Integration Factory
**Goal:** To create a functional, production-ready ticket workspace that integrates *seamlessly* into the existing `apps/web` Dashboard UI/UX. The factory must provide the full lifecycle capabilities without introducing any visible changes to the current dashboard's layout or component structure.

---

## 💡 Architectural Principles (THE NON-NEGOTIABLES)
1.  **UI Constraint:** NO changes to the look, feel, or primary components of `apps/web` are permitted. The new functionality must be implemented by:
    *   A. Adding state management hooks or props to existing components.
    *   B. Introducing a controlled, contextual overlay or modal that mimics native UI elements (e.g., an internal "Focus Panel" within the existing terminal wrapper).
2.  **Data Source:** All context must flow through a new API endpoint (`/v1/context`) that aggregates data from Prisma/ContentFactory logic.

---

## 🏗️ Implementation Pillars (Updated)

### Pillar 1: Data Model Foundation (Schema Update - NO CHANGE)
*   **File:** `packages/db/prisma/schema.prisma`
*   **Action:** Add the `ActiveTicketInstance` relation, linking Company, TicketTemplate, and User. This remains necessary as it is backend data structure work.

### Pillar 2: Backend Context Provider (API - Major Update)
*   **File:** `apps/api/src/routes/tickets.ts` (New Endpoint / Update Existing).
*   **Endpoint:** `POST /v1/context`: This endpoint now becomes the sole source of truth for the ticket's *state*, pulling data from the Company Factory logic. It must return a highly structured JSON payload that the frontend can consume without knowing its internal structure, making it purely an API contract layer.

### Pillar 3: Frontend Integration (The UX Fix)
*   **File:** `apps/web/*` (Multiple components).
*   **Strategy:** Instead of building a new component, we will modify *existing containers*:
    1.  **Dashboard Shell:** The main dashboard view will be modified to detect if the user is in 'Ticket View Mode' (e.g., via route params or state flags) and conditionally render our enhanced terminal/editor context within its existing container boundaries.
    2.  **Terminal Component:** We will modify the *internal logic* of the current terminal component to switch modes: **[Default View] $\leftrightarrow$ [Ticket Focus View]**. The ticket focus view uses the data from the new API endpoint, rendering the Context Pane/File Tree within the existing UI shell boundaries.

---

## 🛠️ Revised Production Workflow (The Factory)
This remains the same but is now framed as a service layer called by Pillar 2's API.

1.  **Factory CLI:** (`packages/content-factory`) - Scaffolding and validation remain key to populating the data source correctly.
2.  **API Gateway:** The factory validates content $\rightarrow$ Populates DB (Prisma) $\rightarrow$ The `apps/api` serves this validated state via `/v1/context`.

---

## 🧪 Verification Plan
*   Test Case: Verify that changing the ticket ID or company slug only updates the data displayed in the existing terminal's internal views, without causing any visible UI structural changes to the surrounding dashboard elements.

This revised plan respects your UX constraints while maintaining the technical ambition of a full content factory. Does this approach meet all requirements for production readiness?