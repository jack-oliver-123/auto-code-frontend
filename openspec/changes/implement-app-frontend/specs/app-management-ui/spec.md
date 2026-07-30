## ADDED Requirements

### Requirement: Owner application editing
The frontend SHALL provide an authenticated owner edit page that loads owner detail and permits modification only of `appName`. It MUST submit a whitelisted payload containing the normalized application id and name.

#### Scenario: Owner opens the edit page
- **WHEN** owner detail loads for `/app/{id}/edit`
- **THEN** the form displays the current application name and read-only context without editable cover, priority, owner, prompt, or deployment-key controls

#### Scenario: Owner saves a valid name
- **WHEN** the owner submits a non-blank changed application name
- **THEN** the frontend sends only `id` and `appName`, confirms success, and returns to the appropriate application view

#### Scenario: Owner submits an invalid name
- **WHEN** the application name is blank or exceeds the supported field limit
- **THEN** the frontend shows inline validation and does not call the update endpoint

#### Scenario: Foreign user opens owner edit
- **WHEN** the backend rejects detail or update as unauthorized
- **THEN** the frontend displays the forbidden state and leaks no application fields

### Requirement: Owner application deletion
The frontend SHALL allow an owner to delete an application only after explicit confirmation, SHALL prevent duplicate deletion, and SHALL remove or navigate away from deleted application data after success.

#### Scenario: Owner confirms deletion from a collection
- **WHEN** the owner confirms deletion of a personal application
- **THEN** the frontend sends only its id, updates the current page without stale records, and preserves a valid pagination position

#### Scenario: Owner confirms deletion from detail or edit
- **WHEN** deletion succeeds from an application route
- **THEN** the frontend clears route-local application state and returns to the personal collection

#### Scenario: Owner cancels deletion
- **WHEN** the confirmation is dismissed
- **THEN** no delete request is sent and the application remains unchanged

#### Scenario: Deletion fails
- **WHEN** the backend rejects or fails the delete operation
- **THEN** the application remains visible and the frontend presents the backend-derived error without claiming success

### Requirement: Administrator application navigation and authorization
The frontend SHALL expose an "Application management" menu destination only to resolved administrator sessions and SHALL protect `/admin/appManage` and `/admin/app/{id}/edit` with administrator route metadata. Frontend visibility MUST NOT be treated as authorization.

#### Scenario: Administrator session resolves
- **WHEN** the current user role is `admin`
- **THEN** the application-management menu item and routes are available

#### Scenario: Ordinary user navigates directly to administrator applications
- **WHEN** a non-administrator enters an administrator application URL
- **THEN** the route guard or backend response redirects to the forbidden state

### Requirement: Administrator application query
The administrator page SHALL match the established user-management information density and SHALL support server pagination, sorting, and filtering by every backend-supported non-time application field. It SHALL protect newer query results from stale responses.

#### Scenario: Administrator opens application management
- **WHEN** the page mounts with an authorized session
- **THEN** it loads a sensible default page and displays application identity, owner, type, featured state, deployment state, and actions

#### Scenario: Administrator applies common filters
- **WHEN** the administrator submits id, name, type, priority, or owner filters
- **THEN** the frontend resets to page one and sends only normalized active filters

#### Scenario: Administrator uses advanced filters
- **WHEN** cover, initialization prompt, or deployment-key filters are supplied
- **THEN** the frontend includes those exact non-time fields while keeping active advanced filters visible

#### Scenario: Older administrator query completes last
- **WHEN** an earlier page or filter response arrives after a newer request
- **THEN** the earlier response MUST NOT replace the current table or card collection

### Requirement: Administrator detail and editing
The frontend SHALL open a dedicated administrator application edit page using the administrator detail endpoint. It SHALL permit only `appName`, `cover`, and `priority` updates and SHALL whitelist the submitted payload.

#### Scenario: Administrator edits application information
- **WHEN** valid name, safe cover value, or valid priority changes are submitted
- **THEN** the frontend sends only `id`, `appName`, `cover`, and `priority` fields that are intentionally part of the edit form

#### Scenario: Administrator enters invalid data
- **WHEN** name, cover, or priority violates its frontend validation rule
- **THEN** inline feedback is shown and no update request is sent

#### Scenario: Administrator detail is missing
- **WHEN** the administrator detail endpoint reports no active application
- **THEN** the page shows not found and does not render an editable form

### Requirement: Administrator featuring action
The administrator application operation bar SHALL provide a featured action that updates the selected application's priority to 99. It SHALL expose pending and failure states and refresh the affected record after success.

#### Scenario: Administrator features an application
- **WHEN** the administrator activates featured for an application whose priority is not 99
- **THEN** the frontend submits an administrator update containing its id and priority 99, then reflects the featured state

#### Scenario: Application is already featured
- **WHEN** the application priority is already 99
- **THEN** the quick featured command is visibly complete or disabled rather than sending a redundant request

#### Scenario: Featuring fails
- **WHEN** the administrator update fails
- **THEN** the previous priority remains displayed and a retryable error is presented

### Requirement: Administrator application deletion
The administrator page SHALL allow deletion of any active application after explicit confirmation and SHALL reconcile the current collection after success without assuming filesystem or deployment details.

#### Scenario: Administrator confirms deletion
- **WHEN** deletion succeeds
- **THEN** the record is removed or the current page is reloaded, pagination is corrected when necessary, and success is announced once

#### Scenario: Administrator cancels deletion
- **WHEN** the confirmation is dismissed
- **THEN** no administrator delete request is sent

#### Scenario: Administrator deletion fails
- **WHEN** deletion is rejected or fails
- **THEN** the record remains present and the backend-derived error is displayed

### Requirement: Responsive management presentation
Application management SHALL use a desktop table with only necessary horizontal scrolling and SHALL switch to action-complete cards on mobile. Edit, delete, feature, search, reset, pagination, loading, empty, and retry commands MUST remain available in both presentations.

#### Scenario: Administrator uses a desktop viewport
- **WHEN** table columns fit the supported desktop layout
- **THEN** records remain scan-friendly and actions use stable column widths without vertical nested scrolling

#### Scenario: Administrator uses a mobile viewport
- **WHEN** the table would require destructive compression
- **THEN** each application is rendered as a mobile card containing its key metadata and all authorized commands

### Requirement: Administrator chat-history review
The frontend SHALL expose an administrator-only chat-history page with server pagination and filters for application id, user id, and message type. It SHALL display desktop rows and mobile cards from the same request state, protect newer results from stale responses, and allow inspection of the full message and navigation to its application.

#### Scenario: Administrator filters chat history
- **WHEN** the administrator submits supported filters
- **THEN** the page resets to page one and sends only normalized active filter fields

#### Scenario: Administrator inspects a message
- **WHEN** the administrator opens a history record
- **THEN** a detail view displays its complete server-provided metadata and message without rendering it as executable HTML

#### Scenario: Administrator opens the related application
- **WHEN** the administrator activates the application command for a history record
- **THEN** the frontend navigates to that application's authenticated workspace

#### Scenario: Older chat-history query completes last
- **WHEN** an earlier page or filter response arrives after a newer request
- **THEN** the earlier response MUST NOT replace the current table or card collection
