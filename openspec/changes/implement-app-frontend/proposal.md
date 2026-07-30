## Why

The backend application APIs and secure preview flow are ready, but the frontend currently stops at authentication and user administration. Users need a complete application workflow that turns a prompt into a streamed build, an isolated preview, a deployment, and manageable application records.

## What Changes

- Replace the authenticated home placeholder with a prompt-first creation experience followed by paginated "My applications" and "Featured applications" collections, each with name filtering and complete loading, empty, and error states.
- Add an authenticated application workspace that loads owner details and cursor-paginated server history, sends the initial prompt automatically only for a new empty conversation, and streams later AI conversations through the POST SSE contract.
- Display the immutable isolated preview returned by the SSE `done` event, support preview refresh for an existing generated draft, and expose deployment as an explicit user action with a reusable deployment URL.
- Add owner application detail/edit/delete workflows, limited to renaming and deleting the current user's applications.
- Add administrator application management matching the existing user-management density, including unrestricted querying, detail navigation, edit, delete, and featured priority updates.
- Add administrator chat-history review with filters, pagination, detail inspection, and navigation back to the owning application.
- Extend routes and menus with permission-aware application destinations while preserving backend authorization as the security boundary.
- Add responsive, accessible, and test-covered UI states for desktop and mobile without adding client-side chat persistence or a new UI/state framework.

## Capabilities

### New Capabilities

- `app-home-discovery`: Prompt-based application creation plus searchable, paginated personal and featured application collections on the home page.
- `app-generation-workspace`: Server-backed AI conversation history, POST SSE streaming, secure generated-site preview, preview refresh, and explicit deployment.
- `app-management-ui`: Owner application editing/deletion plus administrator-wide application and chat-history review workflows.

### Modified Capabilities

None.

## Impact

- Affects Vue routes, global navigation, the authenticated home page, new application pages/components, business service adapters, utilities, and unit/browser tests.
- Consumes regenerated application and chat-history clients in `src/api/` while adding a hand-written `fetch` streaming adapter in `src/services/` for SSE.
- Uses existing Vue 3, Pinia, Vue Router, Ant Design Vue, Axios, session-cookie authentication, and Auto Code design tokens; no new runtime dependency or backend change is required.
- Depends on the backend application CRUD/admin endpoints, `POST /app/chat/gen/code`, `POST /app/preview`, `POST /app/deploy`, and owner/admin chat-history query contracts.
