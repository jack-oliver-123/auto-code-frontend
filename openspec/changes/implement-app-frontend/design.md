## Context

Auto Code is a Vue 3 and TypeScript application using Vue Router, Pinia, Ant Design Vue, Axios, and generated OpenAPI clients. Authentication, session refresh, standalone auth pages, a responsive main layout, and administrator user management already establish the local architectural and visual conventions. The authenticated home page is currently a placeholder and there are no application-facing routes or service adapters.

The backend now provides owner and administrator CRUD operations, personal and featured pagination, persisted chat history, POST-based SSE generation, an isolated time-limited preview flow, and explicit deployment. Generated clients in `src/api/` cover ordinary JSON requests, but their Axios-based SSE method cannot expose browser stream chunks. Backend `Long` values are serialized as strings even though generated declarations may describe numbers, so frontend identifiers require normalization.

The product serves non-technical users who need a quiet operational workspace rather than a marketing-heavy builder. The implementation must retain the existing Auto Code blue-green identity and must work across desktop and mobile without adding a second application-wide vertical scrollbar.

## Goals / Non-Goals

**Goals:**

- Deliver the complete prompt-to-generation-to-preview-to-deployment user journey.
- Provide searchable, paginated personal and featured application discovery.
- Provide owner and administrator application management with correct permission-aware navigation.
- Restore cursor-paginated owner conversations and provide administrator chat-history review.
- Keep API interpretation, identifier normalization, SSE framing, and error mapping outside page components.
- Preserve the existing design system while giving application creation one recognizable, domain-specific interaction signature.
- Cover loading, empty, error, cancellation, expiry, responsive, keyboard, and reduced-motion behavior with automated and browser verification.

**Non-Goals:**

- Persisting chat history, generated content, or credentials in browser storage.
- Editing generated source files directly in the browser.
- Automatically deploying an application when generation completes.
- Replacing backend authorization with frontend role checks.
- Adding another UI library, state manager, SSE dependency, or application-wide data cache.
- Modifying generated files in `src/api/` by hand or changing backend code.

## Decisions

### 1. Keep generated transport clients behind an application service boundary

Create `src/services/app.ts` for JSON operations and application-domain normalization. Pages and components will consume stable frontend records with string `AppId` values rather than generated transport types. The service will whitelist all create, update, delete, and query payloads, unwrap business code `0`, and reject malformed identifiers or missing required response data.

Create a separate hand-written stream adapter, such as `src/services/appGeneration.ts`, using browser `fetch`, `credentials: 'include'`, and `AbortSignal`. It will share `ApiError` semantics with ordinary requests but will not call the generated Axios `chatToGenCode` method.

Alternative considered: call generated functions directly from each page. This was rejected because it duplicates response unwrapping, leaks generated type mismatches into routes, and cannot provide incremental SSE delivery.

### 2. Model generation as an explicit finite state flow

The workspace will keep a local state machine rather than a global chat store:

```text
loading-detail
      |
      +-- generated draft --> refreshing-preview --> ready
      |
      +-- no draft --------> generating-initial
                                  |
idle/ready --> generating-followup +--> preview-ready --> ready
                                  |
                                  +--> failed | cancelled

ready --> deploying --> deployed | deploy-failed
```

The stream adapter will incrementally decode UTF-8, tolerate chunks split at arbitrary byte and line boundaries, assemble SSE frames, support CRLF and multi-line `data:` fields, ignore comments, and dispatch unnamed content events plus the named `done` event. Content data must parse as `{ "d": string }`; `done` data must contain a valid `previewUrl` and finite `expiresAt`. EOF without exactly one valid `done` event is an error.

The page will append the submitted user message immediately, update one AI message in animation-frame batches as content arrives, disable concurrent submissions, and retain interrupted partial text with a clear failed or cancelled state. An `AbortController` will cancel the active request on explicit stop, route leave, or component unmount. A strict named `error` event is terminal only when it contains a positive numeric `code`, a non-blank safe `message`, and `status: "FAILED"`; malformed errors are protocol failures, and no frame may follow a terminal event.

Alternative considered: EventSource. It was rejected because the backend intentionally requires POST JSON so prompts do not appear in URLs.

### 3. Derive initial-generation behavior from server detail and history

The owner workspace route will be `/app/:id`. It loads `/app/get/vo` and the newest server history page before deciding what to do:

- When `codeGenType` is absent and history is empty, the component displays `initPrompt` as the first user message and starts one initial generation for that component instance. Any existing history suppresses duplicate automatic generation, while the backend remains the final duplicate-processing guard.
- When `codeGenType` identifies a stable generated draft, the component restores real server messages, requests `/app/preview` for the latest complete draft, and never fabricates history. History length alone never implies successful generation; `PENDING`, `GENERATING`, `SUCCEEDED`, and `FAILED` lifecycle values control pending and failure states without enabling unavailable actions.

This allows a reload after creation to resume the intended workflow without storing prompts or generated output in router state, local storage, or a URL. Older messages are prepended with a cursor while preserving the transcript scroll position.

### 4. Treat preview as an untrusted isolated document

Only a backend-issued `previewUrl` may be assigned to the preview iframe. The URL must use HTTP or HTTPS, and the iframe will use a restrictive sandbox that permits scripts but not same-origin access, forms, popups, or top navigation. The backend bootstrap redirect and path-scoped HttpOnly cookie remain authoritative.

The UI will track `expiresAt`, mark expired previews unavailable, and offer a refresh command backed by `/app/preview`. It will never construct `tmp/code_output` paths or serve generated bytes through the frontend origin. Preview loading, ready, expired, and failed states occupy a stable right-hand canvas so iframe creation does not shift the workspace.

Alternative considered: `/api/static/{type}_{id}` as the iframe source. It remains a compatibility redirect, but the direct `done.previewUrl` contract is preferred because it avoids an extra authenticated API navigation and exposes expiry metadata.

### 5. Use route-local state and request sequencing

List filters, pagination, modal state, workspace messages, stream state, and deployment state remain local to their pages. Pinia continues to own only cross-page session data. Every paginated loader will use a monotonically increasing request id or cancellation signal so an older response cannot replace a newer filter result.

Routes will be:

- `/` for the session-aware home and application discovery.
- `/app/:id` for the owner's generation workspace.
- `/app/:id/edit` for owner rename and deletion controls.
- `/featured/:id` for sanitized featured application detail.
- `/admin/appManage` for administrator application management.
- `/admin/app/:id/edit` for administrator detail and editing.
- `/admin/chatManage` for administrator chat-history review.

Owner and administrator routes use existing route meta and session guards. Administrator menu visibility is convenience only; backend responses remain the authorization boundary. A `40100` stream error redirects to login with a safe return path, `40301` redirects to password change, and `40101` routes to the existing forbidden page.

### 6. Extend the existing visual system with one application-specific signature

The UI will reuse the established token system:

- Workbench blue `#126BEE` for primary commands and active navigation.
- Preview green `#08A88A` for successful generation and live preview state.
- Blueprint ink `#10233F` for hierarchy and the trace surface.
- Mist `#F4F7FB`, line `#DBE6F2`, and white `#FFFFFF` for quiet working surfaces.
- Signal yellow `#D9A441` for pending or expiring states and danger red `#D94A4A` only for destructive failures.
- Bahnschrift/Aptos Display for restrained headings, Aptos/PingFang SC for body copy, and Cascadia Code for status and generation metadata.

The memorable element is a functional Build Trace rail. On the home prompt dock it shows the real sequence `Prompt -> Generate -> Preview -> Deploy`; in the workspace it becomes a compact live state indicator. It is not decorative numbering: every state maps to an actual workflow transition. Generic hero gradients, decorative card stacks, and oversized marketing copy are excluded.

```text
AUTHENTICATED HOME
+----------------------------------------------------------+
| Auto Code title                         session/account   |
| [ Describe the application........................ ][->] |
| Prompt ----- Generate ----- Preview ----- Deploy          |
+----------------------------------------------------------+
| My applications                    [search] [pagination]  |
| [cover + name + status] [cover + name + status] ...      |
+----------------------------------------------------------+
| Featured applications              [search] [pagination]  |
| [real cover + name]       [real cover + name]       ...  |
+----------------------------------------------------------+

GENERATION WORKSPACE
+----------------------------------------------------------+
| Application name                build state      [Deploy] |
+---------------------------+------------------------------+
| AI message                | Preview loading/empty/iframe |
|              User message |                              |
| ...                       |                              |
| [ Message input       ][>] |                              |
+---------------------------+------------------------------+
```

Repeated application cards use real cover URLs when safe and a restrained typographic fallback otherwise, with radius no greater than 8px. Management pages reuse the user-management toolbar, table, mobile-card switch, spacing, and confirmation language.

### 7. Make responsive behavior structural

Desktop generation uses a stable split workspace with the conversation at roughly 42 percent and preview at 58 percent. The application shell owns the usable viewport; only the conversation transcript scrolls within the shell while the composer and toolbar remain stable. The preview iframe scroll belongs to the isolated generated document.

Below tablet width, conversation and preview become explicit tabs rather than two squeezed columns. The active tab fills the available width, the composer remains reachable above the safe-area inset, and no control depends on hover. Home collections reduce their grid tracks without scaling typography by viewport width. Administrator tables switch to action-complete mobile cards rather than compressing all columns.

### 8. Test contracts at service, page, and browser levels

Unit tests will cover identifier normalization, business response failures, list query mapping, stale response protection, SSE chunk boundaries, multi-line frames, malformed payloads, missing `done`, abort behavior, preview expiry, initial-generation gating, deployment, owner editing, and administrator payload whitelisting.

Component tests will use existing stubs and mock service adapters. Browser QA will exercise the core journey and management pages at representative desktop and mobile viewports, inspect console errors, validate focus and loading states, confirm a nonblank iframe after `done`, and check that the page does not create competing outer scrollbars.

## Risks / Trade-offs

- [The browser Fetch API does not provide generated response typing] -> Keep a small runtime validator at the stream boundary and unit-test malformed events.
- [A disconnected stream may leave partial AI text] -> Mark it interrupted, never treat it as success, and require a valid `done` event before changing the preview.
- [Preview cookies require the editor and preview host to remain same-site] -> Use the backend-provided URL, document the local `localhost` expectation, and present a recoverable preview error when the iframe cannot load.
- [Generated application cover URLs may be unsafe or broken] -> Accept only HTTP(S), use lazy loading and a deterministic fallback, and never inject cover HTML.
- [Administrator filters can make the toolbar dense] -> Keep common fields visible and place remaining non-time filters in a predictable advanced section without hiding active filter state.
- [Long conversations can make workspace loading and rendering expensive] -> Load a bounded newest page, prepend older pages by cursor, and deduplicate records by history id.
- [The existing production bundle is already large] -> Lazy-load new route pages and avoid new runtime dependencies; retain the existing build-size warning as a measured follow-up rather than expanding the initial change.

## Migration Plan

1. Add domain utilities and service adapters with unit tests while existing routes remain unchanged.
2. Add lazy application routes and permission-aware menu entries behind the existing session guard.
3. Replace the authenticated home placeholder and introduce discovery/detail pages.
4. Enable the generation workspace, secure preview, and deployment flow.
5. Add owner and administrator management pages, then complete responsive and browser QA.
6. Roll back by removing the new routes/menu entries and restoring the prior `HomePage`; existing authentication and user administration remain independent.

## Open Questions

No blocking product or backend questions remain. Server-backed chat history and the direct backend-issued preview URL are the accepted contracts.
