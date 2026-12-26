# LAN-shareable simple login app

A tiny, dependency-free Node app that lets friends on the same Wi-Fi network sign up, log in, and open a protected main page using your computer's LAN IP.

## Start

From the repo root:

```bash
npm run share:login
```

Or directly:

```bash
node share-login-app/server.mjs
```

On startup it prints:

```
Share this link with friends: http://192.168.x.x:5174
```

Give that link to friends on the same Wi-Fi. The server listens on `0.0.0.0`, so it is reachable from other devices.

## What it does

- `/signup` — create an account (email + password, minimum 6 characters)
- `/login` — sign in; wrong email/password shows an error
- `/` — protected main page; redirects to `/login` if not signed in
- `Logout` button on the main page
- Passwords are salted and hashed with Node's built-in `scrypt`; no plain-text passwords
- Users are stored locally in `share-login-app/users.json` (auto-created, gitignored)
- Sessions use a signed, HttpOnly cookie; signing secret is `share-login-app/session-secret.json` (auto-created, gitignored)

No npm install is needed — everything uses Node built-ins.

## Change the port

```bash
PORT=6000 npm run share:login
```

Then share `http://<your-ip>:6000`.

## Firewall / network access (macOS)

The app listens on port **5174** by default.

1. Check macOS firewall state:
   ```bash
   sudo /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate
   ```
2. If it says `Firewall is enabled`, allow Node:
   ```bash
   sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add "$(command -v node)"
   sudo /usr/libexec/ApplicationFirewall/socketfilterfw --unblockapp "$(command -v node)"
   ```
3. Confirm the port is listening:
   ```bash
   lsof -nP -iTCP:5174 -sTCP:LISTEN
   ```
4. If friends still cannot connect, your Wi-Fi router may have **AP/client isolation** enabled. Disable that in the router settings, or make sure devices are on the same network (not a guest network).

## Linux (if needed)

```bash
sudo ufw allow 5174/tcp
```

## Windows (if needed)

Windows Defender Firewall → Advanced settings → Inbound Rules → New Rule → Port → TCP 5174 → Allow.

## Notes

- This is an independent mini-app inside the AdminPanel repo; it does not modify the existing React/Firebase application.
- Stop it with `Ctrl+C`.
