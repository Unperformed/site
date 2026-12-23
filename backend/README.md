# ClipForge

ClipForge is a public web tool for any TikTok creator. It connects the
creator's own TikTok account with TikTok Login Kit and uploads a finished
video file into that account's TikTok inbox as a private draft using the
Content Posting API. Nothing is published automatically; the creator reviews
and posts the draft manually in the TikTok app.

Live site: https://unperformed.github.io/site/
Web app: https://unperformed.github.io/site/app.html

## Scopes used

| Scope | Where it is used |
| --- | --- |
| `user.info.basic` | After Login Kit authorization, `GET /v2/user/info/?fields=open_id,union_id,avatar_url,display_name` shows the connected account's name and avatar so the creator can confirm drafts go to the right account. |
| `video.upload` | `POST /v2/post/publish/inbox/video/init/` (FILE_UPLOAD) plus chunked PUTs sends the selected video to the creator's inbox as a draft; `POST /v2/post/publish/status/fetch/` confirms delivery (`SEND_TO_USER_INBOX`). |

No other scopes are requested. ClipForge cannot post publicly, read
messages, access followers, or view other users' data.

## How it works

1. Creator opens `app.html` and clicks **Connect with TikTok**.
2. TikTok Login Kit (`https://www.tiktok.com/v2/auth/authorize/`) asks the
   creator to approve `user.info.basic` and `video.upload`.
3. TikTok redirects to `callback.html` with an authorization code, which is
   exchanged at `POST https://open.tiktokapis.com/v2/oauth/token/`.
4. The app loads and displays the connected profile (`user.info.basic`).
5. The creator selects a finished video; the app initializes an inbox upload,
   PUTs the file in chunks, polls the publish status, and shows the
   `publish_id` and final status.
6. The creator opens the draft in the TikTok app, adds caption/cover, and
   publishes manually.

## Architecture

- Static site + web app (`index.html`, `app.html`, `callback.html`) hosted on
  GitHub Pages.
- Production backend: `backend/worker.js` (Cloudflare Worker) keeps the
  TikTok client secret server-side and proxies token exchange, profile,
  upload-init and status calls.
- Self-hosted / app-review build: the operator enters the app credentials in
  the app's *Operator setup* section; they stay in that browser tab's session
  storage and are sent only to TikTok's official API. This is how the sandbox
  demo in the app-review video was recorded.

## Sandbox demo

The app-review demo video shows the sandbox app end to end: live website →
Open ClipForge → Connect with TikTok → TikTok Login Kit consent for both
scopes → callback token exchange → connected profile → selecting a video →
chunked upload → `SEND_TO_USER_INBOX` status → draft in the TikTok inbox.
