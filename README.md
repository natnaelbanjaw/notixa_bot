# Notixa - Telegram Keyword Monitoring Bot

Notixa is a Telegram monitoring system that combines:
- Telegram Bot API (for user commands and alerts)
- MTProto user client (for reading messages from channels/groups)
- Firebase Firestore (for persistence)
- In-memory cache (for fast keyword filtering)

It lets users monitor keywords globally or per chat and receive alerts when matches appear in monitored chats.

## Features

- User registration on `/start`
- Multi-step keyword flow:
  - `/addkeyword` -> send keyword -> send chat target or `global`
- Multi-step chat flow:
  - `/mykeywords`
  - `/mychats`
  - `/removekeyword <keyword>`
  - `/removechat <chatId>`
- Real-time MTProto message filtering
- Notification deduplication (`sentNotifications`)
- Cache loading from Firestore for fast matching

## Architecture

1. `src/bot.js`
- Handles Telegram bot commands and multi-step user state.
- Writes users/keywords/monitored chats to Firestore.
- Reloads cache after changes.

2. `src/mtproto.js`
- Starts GramJS client using `TELEGRAM_STRING_SESSION`.
- Listens for incoming Telegram messages.
- Sends updates to `filterMessage`.

3. `src/filter.js`
- Reads in-memory cache (`monitoredChats`, `globalKeywords`, `chatKeywords`).
- Checks message text for keyword matches.
- Sends notifications to eligible users.

4. `src/notifier.js`
- Formats alert message.
- Sends message through Bot API.
- Prevents duplicates with Firestore `sentNotifications`.

5. `src/cache.js`
- Loads Firestore collections into memory indexes.

6. `src/firebase.js`
- Firebase init priority:
  1. `FIREBASE_SERVICE_ACCOUNT_JSON`
  2. Split Firebase env vars
  3. Local `serviceAccountKey.json` fallback

## Data Model (Firestore)

- `users/{userId}`
  - `username`
  - `firstName`
  - `createdAt`

- `keywords/{userId}`
  - `globalKeywords: string[]`
  - `chatKeywords: { [chatId]: string[] }`

- `monitoredChats/{chatId}`
  - `name`
  - `userIds: string[]`

- `sentNotifications/{compositeId}`
  - `userId`
  - `chatId`
  - `messageId`
  - `keyword`
  - `timestamp`

## Requirements

- Node.js 18+
- Telegram bot token (BotFather)
- Telegram API ID/HASH (my.telegram.org)
- Telegram user session string (GramJS)
- Firebase project (optional but recommended for persistence)

## Environment Variables

Use `.env`:

```env
BOT_TOKEN=...
API_ID=...
API_HASH=...
PHONE_NUMBER=...
TELEGRAM_STRING_SESSION=...
MT_2FA_PASSWORD=...   # only if your Telegram account has 2FA
PORT=3000

# Optional Bot API base URL override
TELEGRAM_API_URL=https://api.telegram.org
```

Firebase (choose one method):

1. Single JSON env:
```env
FIREBASE_SERVICE_ACCOUNT_JSON={...}
```

2. Split env vars:
`FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_CLIENT_EMAIL`, etc.

3. Local file fallback:
`serviceAccountKey.json` in project root.

## Install & Run

```bash
npm install
node src/server
```

Server startup:
- loads cache
- starts MTProto
- starts bot polling
- exposes health endpoint: `GET /health`

## Create Telegram Session String

If you do not have `TELEGRAM_STRING_SESSION` yet:

```bash
node src/createSession.js
```

Copy output session into `.env` as `TELEGRAM_STRING_SESSION`.

## Common Issues

- `Error: Password is empty`
  - Set `MT_2FA_PASSWORD` if your Telegram account uses 2FA.

- Repeated `polling_error EFATAL AggregateError`
  - Usually DNS/network issue reaching `api.telegram.org`.
  - Check connectivity, DNS, proxy, or `TELEGRAM_API_URL`.

- `Firebase not configured`
  - Provide Firebase env vars or keep `serviceAccountKey.json` in root.

## Notes

- MTProto and Bot API are different auth systems.
- Keep `.env` and service account files private.
- If bot token is exposed, regenerate it immediately in BotFather.
