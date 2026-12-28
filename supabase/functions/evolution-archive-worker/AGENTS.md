# Automatic archive import
- Activation and explicit connection checks wake a bounded import queue; use real connection state, per-instance service-only leases and page checkpoints, arm retries only while pending and unschedule after drain without refreshing the conversation UI.
- Reuse the conversation sync endpoint with service credentials for sync-only access; never expose messages or credentials from the worker, change the bot webhook, or reset archived tombstones.
- Arm the 10-second retry only while an import is running; disconnected instances wait on the 10-minute schedule, because each cron call leaves log rows that grow the database with no app activity.
