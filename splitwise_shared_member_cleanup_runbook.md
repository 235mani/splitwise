# Splitwise -- Supabase Shared-Member Cleanup SQL Runbook

This document contains the SQL commands for managing automatic cleanup
of **inactive invited members** in Splitwise.

## What this cleanup does

After the configured inactivity period, the cleanup function removes
invited members from `public.session_members` for shared sessions.

It preserves: - The shared session itself - The original creator's
membership - The invite token - Expenses and expense splits -
Roommates - Personal sessions

**Important:** Activity is detected when expenses or roommates are
inserted, updated, or deleted. Merely opening or viewing a group does
not refresh its activity timestamp because the React heartbeat is not
being used.

The recommended production TTL is **15 days** (`21600` minutes).

------------------------------------------------------------------------

## 1. Pause deletion but leave the cron job scheduled

The cron job continues to run on its schedule, but the cleanup function
exits without deleting anything.

``` sql
UPDATE public.maintenance_settings
SET cleanup_enabled = FALSE,
    updated_at = NOW()
WHERE id = 1;
```

## 2. Enable automatic deletion

``` sql
UPDATE public.maintenance_settings
SET cleanup_enabled = TRUE,
    cleanup_ttl_minutes = 21600, -- 15 days
    updated_at = NOW()
WHERE id = 1;
```

This enables deletion. A cron job must also be scheduled for automatic
execution.

## 3. Configure the TTL

### 15 days

``` sql
UPDATE public.maintenance_settings
SET cleanup_ttl_minutes = 21600,
    updated_at = NOW()
WHERE id = 1;
```

### 7 days

``` sql
UPDATE public.maintenance_settings
SET cleanup_ttl_minutes = 10080,
    updated_at = NOW()
WHERE id = 1;
```

### 1 minute (testing only)

``` sql
UPDATE public.maintenance_settings
SET cleanup_ttl_minutes = 1,
    updated_at = NOW()
WHERE id = 1;
```

Use a disposable test group when testing short TTLs.

------------------------------------------------------------------------

## 4. Schedule cleanup daily at 12:00 AM IST

Check the cron timezone:

``` sql
SHOW cron.timezone;
```

If it is `UTC` or `GMT`, midnight IST is 18:30 UTC on the previous day.
Use:

``` sql
UPDATE public.maintenance_settings
SET cleanup_schedule = '30 18 * * *',
    updated_at = NOW()
WHERE id = 1;

SELECT cron.schedule(
    'cleanup-inactive-shared-sessions',
    '30 18 * * *',
    'SELECT public.cleanup_inactive_shared_sessions();'
);
```

The cron expression `30 18 * * *` means every day at 18:30 UTC, which is
12:00 AM IST.

If the reported cron timezone is not UTC/GMT, adjust the expression for
that timezone rather than assuming it means midnight IST.

## 5. Stop the cron job completely

This removes the scheduled job. The cleanup function will no longer be
invoked automatically.

``` sql
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'cleanup-inactive-shared-sessions';
```

Optionally disable deletion as an additional safeguard:

``` sql
UPDATE public.maintenance_settings
SET cleanup_enabled = FALSE,
    updated_at = NOW()
WHERE id = 1;
```

## 6. Resume the cron job later

When the cron timezone is UTC/GMT:

``` sql
SELECT cron.schedule(
    'cleanup-inactive-shared-sessions',
    '30 18 * * *',
    'SELECT public.cleanup_inactive_shared_sessions();'
);
```

Enable deletion separately when ready:

``` sql
UPDATE public.maintenance_settings
SET cleanup_enabled = TRUE,
    cleanup_ttl_minutes = 21600, -- 15 days
    updated_at = NOW()
WHERE id = 1;
```

You can schedule the job while `cleanup_enabled` is `FALSE`; it will run
but will not delete memberships.

------------------------------------------------------------------------

## 7. Verify the saved cleanup settings

``` sql
SELECT *
FROM public.maintenance_settings;
```

This shows application-level configuration: - `cleanup_enabled`: whether
the cleanup function is allowed to delete - `cleanup_ttl_minutes`:
inactivity threshold in minutes - `cleanup_schedule`: intended schedule
saved in the settings table - `updated_at`: when the settings row was
last changed

## 8. Verify the actual cron job

``` sql
SELECT jobid, jobname, schedule, active
FROM cron.job
WHERE jobname = 'cleanup-inactive-shared-sessions';
```

This shows the scheduler's actual job: - `jobname`: scheduled job name -
`schedule`: actual cron schedule - `active`: whether the scheduler job
is active

If this query returns zero rows, the job is not scheduled.

**The settings table and `cron.job` are separate:** changing
`maintenance_settings.cleanup_schedule` alone does not change the actual
cron job. Use `cron.schedule(...)` to create or update the scheduler
entry.

## 9. Check recent cron execution history

``` sql
SELECT
    jobid,
    status,
    start_time,
    end_time,
    return_message
FROM cron.job_run_details
WHERE jobid = (
    SELECT jobid
    FROM cron.job
    WHERE jobname = 'cleanup-inactive-shared-sessions'
)
ORDER BY start_time DESC
LIMIT 10;
```

A successful execution does not necessarily mean memberships were
deleted; there may have been no expired invited memberships.

## 10. Manually run cleanup

``` sql
SELECT public.cleanup_inactive_shared_sessions();
```

It returns the number of invited-member rows deleted.

**Caution:** The function respects `cleanup_enabled` and the configured
TTL. If cleanup is disabled, it returns `0`. If enabled, it can delete
every qualifying invited membership across all shared sessions---not
just a test group.

------------------------------------------------------------------------

## 11. Test with a disposable shared group

Use only a temporary test group and a second test user. Do not age a
real group's activity timestamp.

### A. Pause the scheduled job during the manual test

``` sql
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'cleanup-inactive-shared-sessions';
```

### B. Enable cleanup with a one-minute TTL

``` sql
UPDATE public.maintenance_settings
SET cleanup_enabled = TRUE,
    cleanup_ttl_minutes = 1,
    updated_at = NOW()
WHERE id = 1;
```

### C. Find the test session

``` sql
SELECT
    id,
    title,
    created_by,
    invite_token,
    last_activity_at
FROM public.shared_sessions
WHERE session_type = 'shared'
ORDER BY created_at DESC;
```

Copy the ID of the disposable test session.

### D. Make only that test session appear inactive

Replace the placeholder with the test session UUID:

``` sql
UPDATE public.shared_sessions
SET last_activity_at = NOW() - INTERVAL '2 minutes'
WHERE id = 'YOUR_TEST_SESSION_ID';
```

### E. Run cleanup manually

``` sql
SELECT public.cleanup_inactive_shared_sessions();
```

### F. Verify the session and memberships

``` sql
SELECT *
FROM public.shared_sessions
WHERE id = 'YOUR_TEST_SESSION_ID';
```

``` sql
SELECT *
FROM public.session_members
WHERE session_id = 'YOUR_TEST_SESSION_ID';
```

Confirm that the creator remains a member, invited members have been
removed, and the session itself still exists. Also verify that the
invite token, expenses, expense splits, and roommates remain.

### G. Restore production settings and schedule

Keep deletion disabled until you are ready to resume production cleanup:

``` sql
UPDATE public.maintenance_settings
SET cleanup_enabled = FALSE,
    cleanup_ttl_minutes = 21600, -- 15 days
    cleanup_schedule = '30 18 * * *',
    updated_at = NOW()
WHERE id = 1;
```

``` sql
SELECT cron.schedule(
    'cleanup-inactive-shared-sessions',
    '30 18 * * *',
    'SELECT public.cleanup_inactive_shared_sessions();'
);
```

When ready for production, run the **Enable automatic deletion** command
in Section 2.

------------------------------------------------------------------------

## Quick reference

  ---------------------------------------------------------------------------------
  Goal                                Action
  ----------------------------------- ---------------------------------------------
  Pause deletion, keep cron running   Set `cleanup_enabled = FALSE`

  Enable deletion                     Set `cleanup_enabled = TRUE`

  Change inactivity period            Update `cleanup_ttl_minutes`

  Run daily at midnight IST (cron     Schedule `30 18 * * *`
  timezone UTC/GMT)                   

  Stop cron completely                Run `cron.unschedule(...)`

  Resume cron                         Run `cron.schedule(...)`

  Check cleanup settings              Query `public.maintenance_settings`

  Check actual scheduled job          Query `cron.job`

  Check execution history             Query `cron.job_run_details`

  Run cleanup manually                Call
                                      `public.cleanup_inactive_shared_sessions()`
  ---------------------------------------------------------------------------------

## Safety reminders

1.  Personal sessions are not targeted by this cleanup function.
2.  The original creator's membership is preserved.
3.  Shared sessions, invite tokens, expenses, expense splits, and
    roommates are preserved.
4.  Only invited-member rows are deleted when a shared session exceeds
    the configured inactivity threshold.
5.  Without a React heartbeat, merely opening or viewing a group does
    not refresh `last_activity_at`.
6.  Keep cleanup disabled or unschedule the cron job whenever you do not
    want automatic cleanup to run.
7.  The one-minute TTL is for testing only. Use 15 days for the intended
    production configuration.
