# Evolution media persistence verification

The app now saves recovered originals in the private Supabase `whatsapp-media` bucket. Object keys hash the configured source and conversation/message identity. Converted audio is stored separately. Neither the archive nor provider messages are rewritten. Only the authorized function serves these objects after archive ownership validation.

## External Evolution container

The project contains the app's Dockerfile, not the Evolution deployment or its storage service configuration. Container persistence cannot be established from a saved Message row or an S3 “Media not found” response. No container has been restarted or modified.

With access to the Evolution deployment, verify:

1. Confirm the exact deployed Evolution version, its media storage settings, and whether media saving is enabled. Inspect keys privately; never paste them into logs.
2. Confirm object storage bucket/endpoint configuration, credentials, connectivity and lifecycle retention. Do not assume the instance/session volume stores media files.
3. If MinIO or another local storage service runs in Docker, confirm its actual data directory is mounted on a named volume or persistent host path. Preserve that volume during container updates; never remove it to troubleshoot.
4. Recover one known audio and image, verify the objects exist in the configured storage, and note checksums privately.
5. During a planned non-destructive restart/update, verify the same objects still exist and can be read; compare their checksums. Do not restart without authorization or delete original messages.

Logs in `evolution-conversations` expose stage labels, duration, availability and persistence status, never base64, media keys, contact identifiers, credentials or provider payloads.