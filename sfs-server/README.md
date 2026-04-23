# Ekoloko SmartFox compatibility server

This folder now contains a hybrid Node.js server that can speak in two modes:

- Legacy test mode used by the local reconstruction UI (`0x5A` framed JSON packets)
- SmartFoxServer 1.x style XML socket mode for the original Flash client

It also now includes:

- A local persistent user database at `sfs-server/data/ekoloko.sqlite`
- Local overrides for `sfs_servers.xml`, `urls_general.xml`, and `urls.xml` so the archived client points to `localhost`
- Root redirect to the original archived registration page

## What currently works

- Flash socket policy response (`<policy-file-request/>`)
- `verChk -> apiOK`
- `rndK`
- `login -> logOK/logKO`
- `getRmList -> rmList`
- `joinRoom -> joinOK/joinKO`
- Room presence updates: `uER`, `userGone`, `uCount`
- Public and private chat: `pubMsg`, `prvMsg`
- User and room variables: `setUvars`, `setRvars`, `uVarsUpdate`, `rVarsUpdate`
- Extension requests: `xtReq -> xtRes`
- Stubbed Ekoloko extensions such as `LoginExtension`, `MessagingExtension`, `StaticDataExtension`, `GetUserVarsExtension`, `SetSkinExtension`, `SetImageExtension`, `SetMoodExtension`, and `PingExtension`

## Run

```bash
cd sfs-server
npm install
npm start
```

TCP SmartFox socket: `9339`

HTTP helper endpoints:

- `http://127.0.0.1:8080/`
- `http://127.0.0.1:8080/ekoloko/register.html?language=iw`
- `http://127.0.0.1:8080/ekoloko/index.html?language=iw`
- `http://127.0.0.1:8080/api/rooms`
- `http://127.0.0.1:8080/crossdomain.xml`

## Current limit

This is a compatibility layer, not yet a full recreation of the original Ekoloko backend.
The original game appears to depend on many custom SmartFox extensions and web endpoints, including data from the missing `ekoloko-web`, `ekoloko-json`, and `ekoloko-i18n` services.

The biggest missing pieces are:

- Real game-specific extension logic and data payloads for inventory, NPCs, quests, stores, houses, cards, gifts, multiplayer tasks, and trades
- Original persistence/database behavior
- Full BlueBox HTTP fallback compatibility
- Matching web `.action` endpoints used by the login and account flows

## Practical next step

Point the archived client config to this server, record the exact `xtReq` commands the Flash client sends after login, and then implement the missing extension responses one command at a time.
