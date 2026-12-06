# Shared expenses integration status

## React changes in this update
- App initializes or restores an anonymous-auth shared session.
- Invite links use `?invite=<invite_token>` and join the existing session.
- The active session ID is kept in localStorage.
- Roommates load from Supabase and use the existing roommate service for create/update/delete.
- Expenses load from Supabase and use the expense service for create/update/delete.
- Added a shared-session header with Invite (copy link) and manual Refresh actions.
- Roommate removal now passes the roommate ID instead of an array index.
- Existing expense IDs and version fields are retained in the expense service mapping.

## Database work still required
The React code now calls these expense RPC functions:
- `create_expense`
- `update_expense`
- `delete_expense` (expects `p_expected_version`)

These RPC functions have not yet been created/verified in the database. Expense listing and roommate operations use the existing tables/services, but expense create/edit/delete will not work until the RPCs are installed.

Realtime synchronization is not enabled yet. The Refresh button is the current manual sync mechanism.

## Existing local data
The previous LocalStorage keys (`splitwise_roommates`, `splitwise_expenses`) are not deleted or overwritten by this update. This update does not automatically migrate that browser-local data into Supabase. We should plan and test a one-time import before removing the old local data.

## Environment
The ZIP intentionally excludes `.env.local`, `.git`, `node_modules`, and `dist`. Keep your existing `.env.local` in the project folder.
