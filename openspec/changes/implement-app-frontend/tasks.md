## 1. Domain and Transport Foundation

- [x] 1.1 Add application-facing domain types and normalization helpers for string IDs, pagination data, dates, status labels, cover fallbacks, and trusted preview/deployment URLs.
- [x] 1.2 Regenerate the OpenAPI clients without hand-editing generated files, then add `src/services/app.ts` as the JSON API adapter for create, detail, lists, preview, deploy, and owner/administrator mutations.
- [x] 1.3 Whitelist owner and administrator mutation payloads separately so ordinary users can only submit the application name while administrators can submit name, cover, and priority.
- [x] 1.4 Add focused unit tests for response unwrapping, string ID preservation, query serialization, malformed responses, and mutation payload whitelisting.
- [x] 1.5 Add `src/services/appGeneration.ts` using credentialed `fetch`, `AbortSignal`, and an incremental SSE parser for the generation endpoint.
- [x] 1.6 Make the SSE parser handle arbitrary UTF-8 chunk boundaries, CRLF framing, comments, and multiline `data` fields, and validate both content events and the single terminal event at runtime.
- [x] 1.7 Map HTTP, authentication, malformed-event, premature-EOF, duplicate-terminal-event, and cancellation cases into stable generation errors for the UI.
- [x] 1.8 Add SSE unit tests covering split chunks, CRLF, comments, multiline events, malformed JSON, invalid payloads, missing or duplicate terminal events, HTTP failures, authentication failures, and abort behavior.
- [x] 1.9 Add chat-history normalization and service adapters for owner cursor pagination and administrator filtering, with focused unit tests.

## 2. Routes, Layout, and Shared Application UI

- [x] 2.1 Register lazy-loaded routes for the generation workspace, owner edit page, featured detail page, administrator application pages, and administrator chat-history review with the required authentication metadata.
- [x] 2.2 Add the administrator application and chat-history menu items and verify they are visible only to administrators while direct navigation remains protected by the route guard.
- [x] 2.3 Update the main layout route modes so the generation workspace can use the available viewport with a single intentional scroll owner and other pages retain the existing application shell.
- [x] 2.4 Build reusable application cover, metadata, status, empty-state, loading-state, error-state, pagination, and collection components using existing Ant Design Vue patterns and safe image fallbacks.
- [x] 2.5 Add route and navigation tests for authenticated, unauthenticated, owner, and administrator access paths.

## 3. Home and Featured Discovery

- [x] 3.1 Replace the authenticated home placeholder with the prompt composer, preserving the current guest authentication experience.
- [x] 3.2 Wire prompt submission to application creation, prevent duplicate submission, surface validation and API failures, and navigate to `/app/:id` only after a valid application ID is returned.
- [x] 3.3 Implement independent "My Apps" and "Featured Apps" collections with name search, pagination capped at 20 items, loading, empty, error, retry, and stale-request protection.
- [x] 3.4 Add owner actions for opening, editing, and deleting personal applications, including destructive confirmation and page reconciliation when the last item is removed.
- [x] 3.5 Implement the featured application detail page with sanitized application metadata, cover fallback, and a safe preview entry when a valid preview is available.
- [x] 3.6 Add component tests for prompt creation, independent collection state, search reset, pagination, stale responses, delete reconciliation, and guest-home preservation.

## 4. Generation Workspace

- [x] 4.1 Build the workspace toolbar, desktop conversation/preview split, mobile conversation/preview tabs, message timeline, prompt composer, deployment action, and stable preview canvas states.
- [x] 4.2 Load application detail and server history on entry, show the initial prompt only for a new empty conversation, and automatically start generation exactly once when no generated draft or prior history exists.
- [x] 4.3 Restore and cursor-page real server messages, stream assistant content into one in-progress message, prevent concurrent sends, and abort active requests on stop, route change, or unmount without persisting content client-side.
- [x] 4.4 Handle authentication, authorization, network, validation, and generation failures without losing the current-session messages or leaving the workspace in a false success state.
- [x] 4.5 After the terminal SSE event, validate and render the backend-issued preview URL in a restrictively sandboxed iframe, preserve canvas dimensions through state changes, and support preview refresh after expiry or load failure.
- [x] 4.6 For already-generated applications, request a fresh secure preview and display only genuine server history without fabricating chat messages.
- [x] 4.7 Wire deployment to the backend, disable invalid or duplicate deployment attempts, and present the returned URL with open and copy actions.
- [x] 4.8 Add workspace tests for initial-generation gating, content accumulation, completion, cancellation, route cleanup, error recovery, secure preview handling, expiry refresh, generated-app entry, and deployment.

## 5. Owner and Administrator Management

- [x] 5.1 Implement the owner application edit page with detail loading, ownership-aware access handling, name validation, save feedback, and delete confirmation.
- [x] 5.2 Implement the administrator application list using the established user-management visual pattern, with supported field filters, page sizes capped at 100, sorting, loading, empty, error, and stale-request protection.
- [x] 5.3 Provide responsive administrator results as a desktop table and mobile cards without duplicating request or mutation state.
- [x] 5.4 Implement the administrator edit page with application detail loading and validated name, cover, and priority fields while sending only the supported update fields.
- [x] 5.5 Add administrator actions for edit, delete, and feature; make feature explicitly set priority to `99`, confirm destructive actions, and reconcile the active result page after mutations.
- [x] 5.6 Add owner and administrator component tests for access failures, validation, field whitelisting, filters, pagination, stale responses, feature-to-99 behavior, deletion, and mobile/desktop render modes.
- [x] 5.7 Add administrator chat-history filtering, pagination, detail inspection, responsive cards/table, stale-request protection, and application navigation with component and browser tests.

## 6. Visual, Responsive, and Accessibility Pass

- [x] 6.1 Apply the existing Auto Code color, typography, spacing, border, and motion tokens consistently across all new pages, keeping cards at no more than an 8px radius.
- [x] 6.2 Implement the workspace Build Trace as a compact live state indicator for idle, generating, preview-ready, deployed, and failure states without decorative noise.
- [x] 6.3 Verify tablet and mobile layouts use stable controls, safe-area spacing, non-overlapping text, mobile cards where required, and conversation/preview tabs instead of a compressed split view.
- [x] 6.4 Add keyboard-visible focus, accessible names and tooltips for icon controls, live-region treatment for streaming/status feedback, reduced-motion support, and correct disabled/busy semantics.

## 7. Verification and Handoff

- [x] 7.1 Run targeted ESLint checks without auto-fixing unrelated files and run all new unit/component tests.
- [x] 7.2 Run the project type check and production build, documenting any pre-existing warnings separately from failures introduced by this change.
- [x] 7.3 Exercise the authenticated owner flow in a browser at desktop and mobile sizes: create, automatic generation, stream completion, preview, deploy, edit, search, paginate, and delete.
- [x] 7.4 Exercise administrator list, filtering, editing, featuring, deleting, permission failures, and responsive table/card behavior in a browser.
- [x] 7.5 Capture desktop and mobile screenshots, inspect console and network failures, and verify the iframe is nonblank, correctly framed, sandboxed, and refreshed through the secure preview endpoint.
- [x] 7.6 Confirm generated API files were regenerated rather than hand-edited, no chat history or generated content is persisted client-side, and every requested route has loading, empty, error, and authorization handling where applicable.
