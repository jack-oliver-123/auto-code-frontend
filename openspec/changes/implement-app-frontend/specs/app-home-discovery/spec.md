## ADDED Requirements

### Requirement: Session-aware application home
The frontend SHALL present the authenticated application home in this vertical order: product title, application prompt composer, personal application collection, and featured application collection. It SHALL preserve the existing guest authentication experience when no session exists and SHALL not invoke owner-only APIs for a guest.

#### Scenario: Authenticated user opens the home page
- **WHEN** a valid user session resolves on `/`
- **THEN** the prompt composer, personal collection, and featured collection are displayed in the required order

#### Scenario: Guest opens the home page
- **WHEN** session resolution identifies an unauthenticated visitor
- **THEN** the guest login and registration experience is displayed and no personal application request is sent

#### Scenario: Session resolution is pending
- **WHEN** the login store has not finished resolving the current session
- **THEN** the page preserves stable dimensions and does not flash authenticated application data

### Requirement: Prompt-based application creation
The authenticated home SHALL let a user submit a non-blank natural-language prompt, SHALL create the application through `POST /app/add`, and SHALL navigate to the owner workspace for the returned application id. The prompt MUST NOT be placed in the route URL, browser storage, or logs.

#### Scenario: User creates an application
- **WHEN** an authenticated user submits a prompt containing non-whitespace text
- **THEN** the frontend sends a trimmed `initPrompt`, accepts a valid returned id, and navigates to `/app/{id}`

#### Scenario: User submits a blank prompt
- **WHEN** the prompt contains only whitespace
- **THEN** the frontend shows an inline validation message and does not call the create endpoint

#### Scenario: Creation fails
- **WHEN** the create endpoint fails or returns an invalid application id
- **THEN** the frontend keeps the entered prompt available, restores the submit control, and presents an actionable error

#### Scenario: User submits creation more than once
- **WHEN** a create request is already pending
- **THEN** further submissions are ignored until the first request resolves

### Requirement: Personal application discovery
The authenticated home SHALL query the current user's active applications with a maximum page size of 20, SHALL support explicit name filtering and pagination, and SHALL render each result with a stable identifier, application name, safe cover or fallback, generation status, deployment status, and access to its owner workspace.

#### Scenario: Personal applications load
- **WHEN** the personal collection request succeeds
- **THEN** normalized application cards and pagination metadata are displayed without exposing `initPrompt` in the collection

#### Scenario: User searches personal applications
- **WHEN** the user submits a name filter
- **THEN** pagination resets to page one and the request contains the trimmed name and a page size no greater than 20

#### Scenario: Personal collection is empty
- **WHEN** the owner has no matching applications
- **THEN** the page shows an unframed empty state that directs the user to the prompt composer

#### Scenario: An older personal request finishes last
- **WHEN** filters or pages change before an earlier request resolves
- **THEN** the earlier response MUST NOT replace the latest requested collection

### Requirement: Featured application discovery
The home SHALL query applications whose backend featured priority is 99, SHALL support explicit name filtering and pagination with a maximum page size of 20, and SHALL link each result to a sanitized featured detail view.

#### Scenario: Featured applications load
- **WHEN** the featured collection request succeeds
- **THEN** the page displays safe public metadata and never expects `initPrompt`, `userId`, or `deployKey`

#### Scenario: User searches featured applications
- **WHEN** the user submits a featured-name filter
- **THEN** the frontend resets featured pagination to page one and sends the trimmed filter independently of the personal collection

#### Scenario: Featured collection fails
- **WHEN** the featured request fails while the personal request succeeds
- **THEN** the featured section shows its own retry state without removing the personal results

### Requirement: Sanitized featured application detail
The frontend SHALL provide a read-only featured detail route backed by `GET /app/good/get/vo`. It SHALL show the application's safe public metadata and deployed experience when available, and MUST NOT display owner editing controls or infer omitted sensitive fields.

#### Scenario: User opens a featured application
- **WHEN** the public featured detail endpoint returns an eligible application
- **THEN** the frontend displays its name, cover, generation type, dates, and deployment link or preview without requesting owner detail

#### Scenario: Featured application is unavailable
- **WHEN** the endpoint reports that the application is missing or no longer featured
- **THEN** the frontend shows a not-found state without distinguishing those backend conditions

### Requirement: Responsive and accessible discovery controls
Prompt, search, cards, pagination, empty states, and retry controls SHALL remain operable by keyboard and readable across supported desktop and mobile widths. Text and commands MUST NOT overlap or overflow their containers.

#### Scenario: User navigates discovery with a keyboard
- **WHEN** focus moves through the prompt, filters, application actions, and pagination
- **THEN** every interactive control has a visible focus state and an accessible name in logical order

#### Scenario: User opens the home on mobile
- **WHEN** the viewport is narrower than the desktop grid
- **THEN** collections reduce to stable single or compact grid tracks, commands remain reachable, and the page uses one outer vertical scrollbar
