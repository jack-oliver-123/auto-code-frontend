## ADDED Requirements

### Requirement: Owner generation workspace
The frontend SHALL provide `/app/{id}` as an authenticated owner workspace with application name on the left of its toolbar, deployment controls on the right, server-backed conversation on the left of the core region, and generated-site preview on the right. It MUST load owner detail and the newest history page before enabling generation.

#### Scenario: Owner opens an application
- **WHEN** the owner detail request succeeds
- **THEN** the workspace displays the application identity and enables actions appropriate to its generation and deployment state

#### Scenario: Non-owner opens an application
- **WHEN** the backend returns the no-authority response
- **THEN** the frontend navigates to the forbidden state and displays no application detail

#### Scenario: Application is missing
- **WHEN** the owner detail request reports not found
- **THEN** the workspace presents the existing not-found navigation pattern

### Requirement: Initial generation starts from the stored prompt
When owner detail has no `codeGenType` and server history is empty, the workspace SHALL display `initPrompt` as the first user message and SHALL automatically start one generation request for that component instance. Existing history or a generated draft MUST suppress automatic regeneration, and the workspace MUST NOT fabricate prior messages.

#### Scenario: Newly created application enters the workspace
- **WHEN** owner detail contains a non-blank `initPrompt`, no `codeGenType`, and no history records
- **THEN** the prompt appears as a right-aligned user message and one POST generation stream starts with the application id

#### Scenario: Existing generated application enters the workspace
- **WHEN** owner detail contains a valid `codeGenType`
- **THEN** no generation request starts automatically, genuine server history is displayed, and a fresh preview is requested

#### Scenario: Initial generation cannot start
- **WHEN** detail lacks both a completed generation type and a usable initialization prompt
- **THEN** the frontend reports that generation cannot start and does not submit an empty message

### Requirement: Server-backed conversation history
The workspace SHALL load a bounded newest history page, render records in chronological order, and allow older records to be prepended by cursor without persisting messages in browser storage or duplicating history records.

#### Scenario: Owner opens an existing conversation
- **WHEN** the history endpoint returns one or more records
- **THEN** the workspace displays only those server records in chronological order and does not resend the initialization prompt

#### Scenario: Owner loads older messages
- **WHEN** the newest page reports `hasMore` and the owner requests earlier history
- **THEN** the workspace requests `nextCursor`, prepends unseen records, and preserves the transcript scroll position

#### Scenario: History loading fails
- **WHEN** the history request fails before the workspace is initialized
- **THEN** the workspace presents a retryable detail error and does not start generation from uncertain state

### Requirement: POST SSE conversation streaming
The frontend SHALL consume `POST /app/chat/gen/code` with JSON, session credentials, and incremental SSE parsing. It SHALL render user messages on the right and one incrementally updated AI message on the left, and SHALL accept generation as successful only after exactly one valid named `done` event.

#### Scenario: Stream reports a generation error
- **WHEN** the stream emits a named `error` event containing a positive numeric `code`, a non-blank safe `message`, and `status: "FAILED"`
- **THEN** the frontend treats it as the single terminal event, displays the safe message, retains partial conversation content and the previous preview, and MUST NOT report premature EOF

#### Scenario: Stream reports a malformed or non-terminal error
- **WHEN** an `error` payload is malformed, has an unexpected status, or any content or completion frame follows it
- **THEN** the frontend rejects the stream as a protocol failure and MUST NOT accept a generated result

#### Scenario: Content spans network chunks
- **WHEN** UTF-8 bytes, SSE lines, or JSON data are split across arbitrary response chunks
- **THEN** the parser reconstructs the same ordered AI text without loss or duplication

#### Scenario: Stream completes successfully
- **WHEN** content events are followed by one valid `done` event containing `previewUrl` and `expiresAt`
- **THEN** the AI reply is finalized, the preview metadata is accepted, and the composer becomes available for another message

#### Scenario: Stream closes without done
- **WHEN** the HTTP body ends after zero or more content events without a valid `done`
- **THEN** the frontend marks the reply interrupted, leaves the previous preview unchanged, and reports a retryable failure

#### Scenario: Stream sends malformed event data
- **WHEN** a content or completion event does not match its required JSON shape
- **THEN** the frontend cancels consumption, does not update the preview, and reports a protocol error

#### Scenario: User submits during generation
- **WHEN** a generation stream is active
- **THEN** the frontend disables duplicate submission while retaining an explicit stop command

### Requirement: Stream lifecycle and authentication handling
The workspace SHALL associate each generation with an `AbortController`, SHALL abort it on user stop, route leave, or component unmount, and SHALL map stream HTTP or business failures to the same authentication and permission outcomes as Axios requests.

#### Scenario: User stops generation
- **WHEN** the user activates stop during an active stream
- **THEN** the request is aborted, partial AI text is visibly marked interrupted, and no completion preview is accepted

#### Scenario: User leaves during generation
- **WHEN** the workspace unmounts with an active stream
- **THEN** the request is aborted and no later callback mutates the destroyed page

#### Scenario: Stream request is unauthenticated
- **WHEN** the stream response represents `40100`
- **THEN** the frontend redirects to login with a safe return path

#### Scenario: Initial-password account attempts generation
- **WHEN** the stream response represents `40301`
- **THEN** the frontend redirects to the required password-change route

### Requirement: Isolated generated-site preview
The workspace SHALL load only a validated backend-issued HTTP(S) preview URL in a stable iframe canvas after successful generation or `POST /app/preview`. The iframe MUST remain sandboxed without same-origin, form, popup, or top-navigation privileges, and the frontend MUST NOT construct or directly expose generated output paths.

#### Scenario: Generation returns preview metadata
- **WHEN** the stream emits a valid `done` event
- **THEN** the right canvas navigates to the returned bootstrap URL and allows its isolated redirect and relative assets to load

#### Scenario: Existing application has a completed draft
- **WHEN** the workspace loads an application with `codeGenType`
- **THEN** it requests a fresh preview grant and loads the returned immutable snapshot without regenerating

#### Scenario: Preview expires
- **WHEN** the current time reaches `expiresAt`
- **THEN** the canvas marks the preview expired and offers an owner-authorized refresh action

#### Scenario: Preview refresh fails
- **WHEN** a refresh request fails
- **THEN** the current successful preview remains unchanged when still valid and a retry command is displayed

#### Scenario: No preview is ready
- **WHEN** generation has not completed successfully
- **THEN** the right canvas retains stable dimensions and shows a purposeful waiting or error state rather than a blank iframe

### Requirement: Explicit deployment
The workspace SHALL deploy only after an explicit owner command using `POST /app/deploy`, SHALL prevent duplicate deployment requests, and SHALL present the returned deployment URL as an external visit command after success.

#### Scenario: Owner deploys generated application
- **WHEN** the owner activates deploy for a completed generated draft
- **THEN** the frontend sends the application id, displays pending state, and then exposes the validated returned deployment URL

#### Scenario: Application has not completed generation
- **WHEN** no completed `codeGenType` is available
- **THEN** deployment remains disabled with a clear state reason

#### Scenario: Deployment fails
- **WHEN** the deploy endpoint fails
- **THEN** the existing preview and conversation remain usable and the toolbar offers a retryable error

### Requirement: Responsive workspace interaction
The workspace SHALL maintain stable toolbar, composer, message, and preview dimensions. Desktop SHALL use a split work surface, while narrower viewports SHALL expose conversation and preview as explicit views without squeezing or overlapping controls.

#### Scenario: Workspace is used on desktop
- **WHEN** sufficient horizontal space is available
- **THEN** conversation and preview remain side by side, the composer remains reachable, and dynamic messages do not resize the preview track

#### Scenario: Workspace is used on mobile
- **WHEN** the split layout cannot fit professional minimum widths
- **THEN** a view switch exposes full-width conversation and preview modes with no inaccessible command or competing outer scrollbar

#### Scenario: Reduced motion is requested
- **WHEN** the user enables reduced motion
- **THEN** streamed content and state changes remain understandable without nonessential transition animation
