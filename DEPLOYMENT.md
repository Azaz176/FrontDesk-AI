# Deploying FrontDesk AI

## Which host? (short answer: Render)

FrontDesk AI is **not** a typical serverless Next.js app. The voice feature keeps a two-way audio stream open between the browser, the server and Amazon Nova 2 Sonic for the whole call. That needs:

| Requirement | Why |
| --- | --- |
| **A long-running Node.js process** | `server.ts` runs Next.js and the `/api/voice` WebSocket together, and holds calls open for up to 5 minutes |
| **WebSocket support** | Browser ↔ server audio streaming |
| **HTTPS** | Browsers only allow microphone access on secure origins (`https://` or `localhost`) |
| **Exactly one instance** | Demo state (calendars, conversations) lives in memory |

**Vercel and Netlify are not suitable:** their functions are short-lived and can't host a WebSocket server. Use one of these instead:

| Option | Effort | Cost (approx.) | Notes |
| --- | --- | --- | --- |
| **A. Render web service** ⭐ | Lowest | Starter plan, a few $/month | Native Node, free HTTPS, WebSockets supported |
| **B. Railway** | Low | Usage-based | Native Node, HTTPS, WebSockets supported |
| **C. AWS Lightsail / EC2 + Caddy** | Medium | Small instance, a few $/month | Everything on AWS, next to Bedrock |

> Avoid free tiers that sleep when idle for client demos. The first visitor would wait for a cold start.

---

## Before you deploy

1. **Bedrock model access** in `us-east-1`: Amazon Nova 2 Sonic and Claude Haiku 4.5. Run `npm run check:nova` locally to confirm voice and tool use work with your keys.
2. **A dedicated IAM user** for the app, with least privilege:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream",
        "bedrock:InvokeModelWithBidirectionalStream"
      ],
      "Resource": "*"
    }
  ]
}
```

3. **An AWS Budget alert** (for example $20/month) so a public demo can't surprise you.
4. A local production test: `npm run build && npm start`, then `npm run test:api`.

## Environment variables

Set these on the host (never commit `.env.local`):

| Variable | Value |
| --- | --- |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | The dedicated IAM user's keys |
| `AWS_REGION` | `us-east-1` |
| `NEXT_PUBLIC_SITE_URL` | Your public URL, e.g. `https://frontdesk.yourdomain.com` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Where "Book a call" emails go |
| `NEXT_PUBLIC_BOOKING_URL` | Optional Calendly or Cal.com link (otherwise a pre-filled email is used) |
| `BEDROCK_CHAT_MODEL_ID` | Optional; default Claude Haiku 4.5 |
| `VOICE_MAX_CALL_SECONDS`, `VOICE_MAX_SESSIONS`, `VOICE_CALLS_PER_HOUR`, `RATE_LIMIT_PER_MINUTE` | Optional cost guards |
| `ALLOWED_ORIGINS` | Only if another domain embeds or calls the voice endpoint |

`NEXT_PUBLIC_*` values are baked in at **build** time, so redeploy after changing them. `PORT` is provided by Render and Railway automatically.

---

## Option A: Render (recommended)

1. Push the project to GitHub (`.env.local` is git-ignored).
2. In Render, choose **New → Web Service**, connect the repository and set:
   - **Runtime:** Node
   - **Build command:** `npm ci && npm run build`
   - **Start command:** `npm start`
   - **Instance type:** Starter or higher (always on)
   - **Health check path:** `/api/health`
   - **Instances:** 1 (don't enable autoscaling, because state is in memory)
3. Add the environment variables above. Render reads the Node version from `"engines"` in `package.json` (Node 22+).
4. Deploy, then open `https://<your-service>.onrender.com/demo` and make a test call.
5. Optional: add a custom domain under **Settings → Custom Domains** (HTTPS is automatic), then set `NEXT_PUBLIC_SITE_URL` to it and redeploy.

## Option B: Railway

1. **New Project → Deploy from GitHub repo**.
2. In service **Settings**, set **Build command** to `npm run build` and **Start command** to `npm start`. Keep **replicas = 1**.
3. Add the environment variables, then **Generate Domain** (HTTPS included).
4. Deploy and test `/demo`.

## Option C: AWS Lightsail or EC2 with Caddy (all on AWS)

1. Create an Ubuntu instance (1 GB RAM or more) in `us-east-1`. Open ports 80 and 443.
2. Point a DNS record (e.g. `frontdesk.yourdomain.com`) at the instance's static IP.
3. Install Node 22 and Caddy, then deploy:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
sudo apt-get install -y caddy
git clone <your-repo> /opt/frontdesk && cd /opt/frontdesk
npm ci && npm run build
sudo nano /opt/frontdesk/.env.local      # paste production variables
```

4. Create a systemd service at `/etc/systemd/system/frontdesk.service`:

```ini
[Unit]
Description=FrontDesk AI
After=network.target

[Service]
WorkingDirectory=/opt/frontdesk
ExecStart=/usr/bin/npm start
Environment=PORT=3000
Environment=BIND_HOST=127.0.0.1
Restart=always
User=ubuntu

[Install]
WantedBy=multi-user.target
```

5. Configure Caddy, which provides automatic HTTPS and proxies WebSockets out of the box. Put this in `/etc/caddy/Caddyfile`:

```
frontdesk.yourdomain.com {
    reverse_proxy 127.0.0.1:3000
}
```

6. Start everything: `sudo systemctl enable --now frontdesk && sudo systemctl reload caddy`.

> On AWS you can also use an EC2 **instance role** with the IAM policy above instead of access keys. The AWS SDK picks it up automatically; leave the key variables unset.

---

## After deploying: checklist

- [ ] `https://<domain>/api/health` returns `{"ok":true,...}`
- [ ] `/demo` → **Call Ava** asks for the microphone, then greets you within about 3 seconds
- [ ] Book an appointment by voice and by chat, and see it appear on the calendar
- [ ] `/dashboard` shows your conversation with AI call notes
- [ ] `node scripts/api-test.mjs https://<domain>`: all checks pass
- [ ] `node scripts/security-test.mjs https://<domain>`: all checks pass (foreign origins get 403)
- [ ] AWS Budget alert is active

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| "Microphone access was blocked" or no mic prompt | The site isn't on HTTPS, or permission was denied. Use the `https://` URL and reset site permissions in the browser. |
| Voice socket closes immediately with 403 | The origin check failed. The page's origin must match the `Host` the server sees. Behind a custom proxy, preserve the `Host` header or add the site URL to `ALLOWED_ORIGINS`. |
| "doesn't have access to Amazon Nova 2 Sonic" | Enable model access in the Bedrock console (us-east-1), and check that the IAM policy includes `InvokeModelWithBidirectionalStream`. |
| "The assistant is busy right now" | Bedrock throttling. Wait a moment, or request a quota increase for the model. |
| Agent hears itself and interrupts | Laptop speakers are too loud. Use headphones, or lower the volume (a barge-in gate filters most echo). |
| Agent replies before I finish speaking | Set `VOICE_ENDPOINTING=LOW` (waits 2 s of silence instead of 1.75 s). |
| Bookings disappear | The server restarted (state is in memory). Expected for the demo; see the persistence notes in docs/customizing-for-a-client.md. |
