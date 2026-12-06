# 4 Kilo Fellowship (`my-fellow`) — REST API Documentation

> **Production Base URL:** `https://my-fellow-api.app.aletcloud.com`  
> **API Prefix:** `/api` (core resources) and `/api/v1` (social graph, feeds, streaks, notifications, actors, media)  
> **Health Check:** `GET https://my-fellow-api.app.aletcloud.com/health` → `{"ok":true,"db":"connected"}`  
> **Object Storage:** AletCloud S3 (`https://s3.aletcloud.com/t1511-my-fellow-media/...`)  
> **Runtime:** Node.js 24, Express 5, MongoDB (AletCloud), Prisma 7

---

## 1. Authentication & Security

### Bearer Authentication
Protected endpoints require:
```http
Authorization: Bearer <TOKEN>
```
The server accepts both **Better-Auth session bearer tokens** and **JWT tokens** (`sub`, `phoneNumber`, `role`, `authVersion`).

### Phone Number Format
All Ethiopian mobile inputs (`09...`, `07...`, `+2519...`, `+2517...`) are normalized to E.164 (`+251...`). SMS OTP delivery uses GeezSMS with a 60-second cooldown and 5-minute expiration.

### Standard Response Envelope
```json
{
  "success": true,
  "message": "Optional status message",
  "data": {}
}
```
Error responses:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "fieldName": { "_errors": ["Error description"] }
  }
}
```

### RBAC Roles & Permissions
Hierarchy (lowest → highest): `member` → `coordinator` → `team_leader` → `leader` → `super_admin`.

Common permissions enforced via `requirePermission(...)`:
- `events.manage`, `events.view`
- `announcements.publish` (Programs CRUD)
- `teams.manage` (Teams, Locations, Join Requests)
- `members.edit` (Leaders CRUD)
- `sermons.media.manage` (Devotions & Videos)
- `users.manage`, `reports.view`, `reports.export`, `finance.view`, `settings.manage`

---

## 2. Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/phone/send-otp` | Public | Send 6-digit SMS OTP to Ethiopian phone number (`{ phoneNumber }`) |
| `POST` | `/api/auth/phone/verify-otp` | Public | Verify OTP (`{ phoneNumber, otp }`), upsert user, return `{ token, user, isNewUser }` |
| `POST` | `/api/auth/signup` | Public | Multipart registration (`uploadSingle` field `image`) |
| `POST` | `/api/auth/signin` | Public | Password-based login (used by Web Admin Portal) |
| `POST` | `/api/auth/lookup-by-phone` | Optional (10/15m) | Look up member registration status by phone number |
| `GET` | `/api/auth/me` | Bearer | Get authenticated user profile, role, and active grants |
| `PATCH` | `/api/auth/profile` | Bearer | Update own profile (supports multipart `image` avatar upload) |
| `POST` | `/api/auth/update-phone` | Bearer | Change verified phone number |
| `POST` | `/api/auth/change-password` | Bearer | Change account password |
| `POST` | `/api/auth/request-otp` | Public | Request OTP for password reset |
| `POST` | `/api/auth/verify-otp` | Public | Verify password-reset OTP |
| `POST` | `/api/auth/reset-password` | Public | Reset password using verified OTP |
| `DELETE` | `/api/auth/account` | Bearer | Soft/permanent account deletion |

---

## 3. Events (`/api/events`)

| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Optional | List published events (admins also see scheduled/unpublished) |
| `GET` | `/api/events/:id` | Optional | Get single event details |
| `POST` | `/api/events` | `events.manage` | Create event (`multipart/form-data` with file field `image`, or JSON with `imageUrl`) |
| `PUT` | `/api/events/:id` | `events.manage` | Update event (multipart `image` or JSON) |
| `PATCH` | `/api/events/:id/publish` | `events.manage` | Toggle `isPublished` flag |
| `DELETE` | `/api/events/:id` | `events.manage` | Delete event |
| `POST` | `/api/events/generate-poster` | `events.manage` | AI poster generation (multipart reference images) |
| `POST` | `/api/events/register` | Bearer | Register current user for an event (`{ eventId }`) |
| `POST` | `/api/events/unregister` | Bearer | Unregister current user (`{ eventId }`) |
| `GET` | `/api/events/registration-status/:eventId` | Bearer | Check whether current user is registered |
| `GET` | `/api/events/registrations` | `reports.view` | List all event registrations |
| `GET` | `/api/events/registrations/:eventId` | `reports.view` | List registrations for a specific event |

**Create Event Fields (`POST /api/events`):**
- `title` (string, min 3), `shortDescription` (string, min 5), `fullDescription` (string)
- `startDate` (ISO 8601), `endDate` (ISO 8601, must be after `startDate`)
- `buttonText` (e.g. `"Register Now"`, `"Notify Me"`), `registrationLimit` / `maxRegistrations` (number | null)
- `isPublished` (boolean), `scheduledAt` (optional ISO 8601)
- `image` (file) or `imageUrl` (string)

---

## 4. Weekly Programs (`/api/programs`)

| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/programs` | Public | List active programs (`?category=&search=`) |
| `GET` | `/api/programs/:id` | Public | Get single program by ID |
| `POST` | `/api/programs` | `announcements.publish` | Create program (`multipart/form-data` file field `image`, or JSON `image` URL) |
| `PUT` | `/api/programs/:id` | `announcements.publish` | Update program |
| `DELETE` | `/api/programs/:id` | `announcements.publish` | Soft-delete program |

**Create Program Fields (`POST /api/programs`):**
- `title` (min 2), `description` (min 3), `day` (e.g. `"Monday"`, `"Thursday"`), `time` (e.g. `"6:00 AM - 7:00 AM"`)
- `category` (e.g. `"General Fellowship"`, `"Prayer"`, `"Team"`), `location` (venue name)
- `coordinates`: JSON string `{"lat":9.033291,"lng":38.76878}` (multipart) or object `{ lat, lng }` (JSON)
- `image`: file upload (`image`) or public URL string

---

## 5. Fellowship Locations (`/api/locations`)

| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/locations` | Public | List fellowship venues (`?search=`) |
| `GET` | `/api/locations/:id` | Public | Get location details |
| `POST` | `/api/locations` | `teams.manage` | Create location (`multipart/form-data` file field `image`, or JSON) |
| `PUT` | `/api/locations/:id` | `teams.manage` | Update location |
| `DELETE` | `/api/locations/:id` | `teams.manage` | Soft-delete location |

**Create Location Fields (`POST /api/locations`):**
- `name` (min 2), `address` (min 2)
- `coordinates`: `{"latitude":9.0358,"longitude":38.7619}` (also accepts `{ lat, lng }`)
- `serviceTimes`: JSON array of strings (e.g. `["Monday 5:15 PM", "Thursday 6:00 AM"]`)
- `googleMapsUrl` (optional — auto-normalized with `https://` or auto-generated from coordinates when omitted)
- `image`: file upload (`image`) or URL

---

## 6. Ministry Teams, Join Requests & Leaders

### Teams (`/api/teams`)
| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/teams` | Public | List ministry teams |
| `GET` | `/api/teams/:id` | Public | Get team details |
| `POST` | `/api/teams` | `teams.manage` | Create team (multipart image upload) |
| `PUT` | `/api/teams/:id` | `teams.manage` | Update team |
| `DELETE` | `/api/teams/:id` | `teams.manage` | Delete team |

### Join Requests (`/api/join-requests`)
| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/join-requests` | Bearer | Submit a ministry team join request |
| `GET` | `/api/join-requests/my` | Bearer | Get current user's join requests |
| `GET` | `/api/join-requests` | `teams.manage` | List all join requests (admin/leader) |
| `PATCH` | `/api/join-requests/:id` | `teams.manage` | Approve or reject a join request |

### Leaders (`/api/leaders`)
| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/leaders` | Public | List fellowship leaders |
| `GET` | `/api/leaders/:id` | Public | Get leader details |
| `POST` | `/api/leaders` | `members.edit` | Create leader (multipart `image`) |
| `PUT` | `/api/leaders/:id` | `members.edit` | Update leader |
| `DELETE` | `/api/leaders/:id` | `members.edit` | Delete leader |

---

## 7. Devotions & Writer Requests (`/api/devotions`)

| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/devotions` | Public | List devotions (supports search/type/author filters) |
| `GET` | `/api/devotions/:id` | Public | Get devotion by ID |
| `POST` | `/api/devotions/:id/view` | Public | Increment view counter |
| `POST` | `/api/devotions/:id/like` | Bearer | Toggle like on devotion |
| `POST` | `/api/devotions` | Approved Author / Leader | Create text or voice devotion (multipart fields: `image`, `media`) |
| `PUT` | `/api/devotions/:id` | Author / Leader | Update devotion |
| `DELETE` | `/api/devotions/:id` | Author / Leader | Delete devotion |
| `POST` | `/api/devotions/writer-requests` | Bearer | Apply to become an approved devotion writer |
| `GET` | `/api/devotions/writer-requests/my` | Bearer | Check own writer request status |
| `GET` | `/api/devotions/writer-requests` | Leader / `sermons.media.manage` | List all writer requests |
| `PATCH` | `/api/devotions/writer-requests/:id` | Leader / `sermons.media.manage` | Approve or reject writer request |

---

## 8. Marketplace (`/api/marketplace`)

| Method | Endpoint | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/marketplace/products` | Public | List products (`?page=1&limit=20&category=`) |
| `GET` | `/api/marketplace/products/:id` | Public | Get product details |
| `POST` | `/api/marketplace/products` | Min role `coordinator` | Create product (`multipart/form-data` field `images` up to 10 files, or JSON `imageUrls`) |
| `PUT` | `/api/marketplace/products/:id` | Min role `coordinator` | Update product |
| `DELETE` | `/api/marketplace/products/:id` | Min role `coordinator` | Delete product |
| `POST` | `/api/marketplace/orders` | Bearer | Place order (`{ items: [{ productId, quantity }] }`) |
| `GET` | `/api/marketplace/orders/my` | Bearer | Get current user's orders |
| `GET` | `/api/marketplace/orders` | Min role `coordinator` | List all store orders |
| `PATCH` | `/api/marketplace/orders/:id/status` | Min role `coordinator` | Update order status |

**Create Product Fields (`POST /api/marketplace/products`):**
- `title` (3–200 chars), `shortDescription` (3–3000 chars), `price` (positive number), `stock` (non-negative int, default `10`), `category` (string, default `"other"`), `isActive` (boolean, default `true`)
- `images` (multipart files) and/or `imageUrls` (JSON array of URLs)

---

## 9. Giving & Payments (`/api/payments`)

Powered by **Jami Payment Gateway** (Telebirr, CBE Birr, M-Pesa, cards).

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payments/init` (alias `/jami/init`) | Bearer | Initialize Jami checkout (`{ amount, phone, reason?, email?, returnUrl? }`) |
| `GET` | `/api/payments/verify/:sessionId` (alias `/jami/verify/:sessionId`) | Bearer | Verify checkout status and persist transaction |
| `POST` | `/api/payments/webhook` (alias `/jami/webhook`) | Jami HMAC | Payment webhook receiver |
| `GET` | `/api/payments/success` | Public | Hosted completion page redirecting to `my-fellow://payment-status?sessionId=...` |
| `GET` | `/api/payments/my-givings` | Bearer | Authenticated user's giving history |

---

## 10. Social Platform & Community (`/api/v1`)

All `/api/v1` write endpoints support the `Idempotency-Key` header.

### Feeds & Posts
- `GET /api/v1/feed` (aliases `/feed/foryou`, `/posts`) — Main discovery feed (`optionalAuth`)
- `GET /api/v1/feed/following` — Following feed (`requireAuth`)
- `GET /api/v1/feed/head` — Lightweight feed head check for pull-to-refresh (`optionalAuth`)
- `POST /api/v1/posts` — Create community post (`requireAuth`)
- `GET /api/v1/posts/:id` — Get post (`optionalAuth`)
- `GET /api/v1/posts/:id/thread` — Get post + replies thread (`optionalAuth`)
- `DELETE /api/v1/posts/:id` — Delete own post (`requireAuth`)
- `PUT /api/v1/posts/:id/repost` & `DELETE /api/v1/posts/:id/repost` — Repost / unrepost (`requireAuth`)

### Interactions, Follows & Profiles
- `PUT /api/v1/posts/:id/like` & `DELETE /api/v1/posts/:id/like` — Like / unlike (`requireAuth`)
- `PUT /api/v1/posts/:id/bookmark` & `DELETE /api/v1/posts/:id/bookmark` — Bookmark / unbookmark (`requireAuth`)
- `GET /api/v1/me/bookmarks` — Saved bookmarks (`requireAuth`)
- `GET /api/v1/profiles/:username` & `GET /api/v1/profiles/:username/posts` — Public profile & posts (`optionalAuth`)
- `PATCH /api/v1/me/profile` — Update social profile (`requireAuth`)
- `POST /api/v1/follows/:id` & `DELETE /api/v1/follows/:id` (aliases `PUT/POST/DELETE /api/v1/users/:id/follow`) — Follow / unfollow (`requireAuth`)
- `GET /api/v1/profiles/:username/followers` | `/following` | `/mutuals`

### Actors, Ministries, Streaks, Videos, Search, Notifications & Media
- `GET /api/v1/actors` & `GET /api/v1/me/postable-actors` — Official (`@fellow`), team, and personal posting identities
- `GET /api/v1/ministries`, `GET /api/v1/ministries/:slug`, `POST /api/v1/ministries/:slug/join`, `POST /api/v1/ministries/:slug/leave`
- `GET /api/v1/streaks/me` (alias `/streak`), `POST /api/v1/streaks/checkin` (alias `/streak/check-in`)
- `GET /api/v1/content/videos`, `POST /api/v1/content/videos`, `DELETE /api/v1/content/videos/:id`
- `GET /api/v1/search`, `GET /api/v1/search/suggest`, `GET /api/v1/trending/tags`
- `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `POST /api/v1/notifications/read`, `PUT /api/v1/me/push-devices`
- `POST /api/v1/me/highlights`, `GET /api/v1/highlights/:id`, `DELETE /api/v1/highlights/:id`
- `POST /api/v1/media/upload-file` (multipart `image`), `POST /api/v1/media/uploads`, `GET /api/v1/media/:id`, `POST /api/v1/me/avatar`, `POST /api/v1/me/cover`
- `GET /api/v1/meta/me` — Bootstrap metadata (`optionalAuth`)

---

## 11. Admin, RBAC, Support & Generic Upload

### Admin (`/api/admin`) — All require `requireAuth` + specific permission
- `GET /api/admin/users` (`users.manage`)
- `GET /api/admin/events` (`events.view`)
- `GET /api/admin/registrations` (`reports.view`)
- `GET /api/admin/registrations/report` (`reports.export`)
- `GET /api/admin/transactions` (`finance.view`)
- `GET /api/admin/stats` (`reports.view`)
- `GET /api/admin/support` (`reports.view`), `PATCH /api/admin/support/:id/status` (`settings.manage`)
- `POST /api/admin/notifications/broadcast` (`settings.manage`), `GET /api/admin/notifications` (`reports.view`)
- `GET /api/admin/health` (`settings.manage`)

### RBAC (`/api/rbac`)
- `PATCH /api/rbac/users/:userId/role` — Assign role
- `POST /api/rbac/users/:userId/grants` — Add explicit permission grant
- `DELETE /api/rbac/users/:userId/grants/:grantId` — Revoke permission grant
- `GET /api/rbac/audit-logs` — View RBAC audit trail
- `PATCH /api/rbac/teams/:teamId/members/:userId` — Assign team role

### Support & Uploads
- `POST /api/support` (`requireAuth`, optional multipart `image`) — Submit support ticket
- `POST /api/upload/single` (`image`), `POST /api/upload/multiple` (`images`), `DELETE /api/upload/:publicId`

---

## 12. Integration Guide: Telegram Bot (`apps/bot`)

The Grammy.js bot ([`apps/bot`](../apps/bot)) runs on AletCloud (`https://my-fellow.app.aletcloud.com`) and talks to `API_BASE_URL=https://my-fellow-api.app.aletcloud.com`.

### Required Environment Variables
```env
NODE_ENV=production
PORT=3000
BOT_TOKEN=<telegram_bot_token>
API_BASE_URL=https://my-fellow-api.app.aletcloud.com
OFFICIAL_CHANNEL_URL=https://t.me/AAU_4Killo_Fellowship
SUPPORT_CONTACTS=@AAU_4Killo_Fellowship
```

### Recommended Bot → API Endpoints
1. **Events & Announcements**: `GET /api/events` and `GET /api/events/:id` (public, no token required).
2. **Weekly Schedule**: `GET /api/programs` and `GET /api/locations` (public, includes `coordinates.lat` / `coordinates.lng` for Telegram `sendLocation`).
3. **Daily Devotions**: `GET /api/devotions` (public) for automated daily devotional broadcasts.
4. **Ministry Teams & Leaders**: `GET /api/teams` and `GET /api/leaders` (public).
5. **Member Lookup / Registration**: `POST /api/auth/lookup-by-phone` (rate-limited: 10 req / 15 min) and `POST /api/auth/phone/send-otp` → `POST /api/auth/phone/verify-otp` to link a Telegram user with a Bearer JWT for `POST /api/events/register`, `POST /api/join-requests`, or `POST /api/payments/init`.
6. **Health Endpoint**: The bot exposes `GET /health` on `PORT` returning `{"status":"ok","service":"my-fellow-bot"}`.

---

## 13. Integration Guide: Website & Admin Portal (`apps/web`)

The Next.js 16 App Router app ([`apps/web`](../apps/web)) serves both the public fellowship website and the admin dashboard.

### Required Environment Variables
```env
NEXT_PUBLIC_API_URL=https://my-fellow-api.app.aletcloud.com/api
API_BASE_URL=https://my-fellow-api.app.aletcloud.com/api
```

### Key Website & Admin Flows
1. **Public SSR / ISR Pages**:
   - Events: `GET /api/events`, `GET /api/events/:id`
   - Programs & Locations: `GET /api/programs`, `GET /api/locations`
   - Devotions & Store: `GET /api/devotions`, `GET /api/marketplace/products`
   - Teams & Leaders: `GET /api/teams`, `GET /api/leaders`
2. **Admin Portal Login**:
   - `POST /api/auth/signin` (password login) or `POST /api/auth/phone/send-otp` + `POST /api/auth/phone/verify-otp`.
   - Pass `Authorization: Bearer <token>` on all admin requests; verify session with `GET /api/auth/me`.
3. **Admin Dashboard Views**:
   - Overview stats & health: `GET /api/admin/stats`, `GET /api/admin/health`
   - User & RBAC management: `GET /api/admin/users`, `PATCH /api/rbac/users/:userId/role`, `GET /api/rbac/audit-logs`
   - Content CRUD (multipart `FormData` with `image` / `images` — do **not** manually set `Content-Type` header so the browser attaches the boundary):
     - `POST/PUT/DELETE /api/events`, `/api/programs`, `/api/locations`, `/api/teams`, `/api/leaders`, `/api/devotions`, `/api/marketplace/products`
   - Registrations, Finance & Broadcasts:
     - `GET /api/admin/registrations`, `GET /api/admin/registrations/report`, `GET /api/admin/transactions`, `POST /api/admin/notifications/broadcast`
4. **Media Domains (Next.js `images.remotePatterns` & CSP)**:
   - Allow `https://s3.aletcloud.com` (new AletCloud S3 uploads) and `https://res.cloudinary.com` (legacy media).
