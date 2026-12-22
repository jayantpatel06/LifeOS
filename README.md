# LifeOS

LifeOS is an installable, offline-first web app. All eight workspace pages work without an account.

| Page | What you can do |
| --- | --- |
| Today (`/today`) | Add tasks for today, pin plain-text stickies, check habits and run a custom focus timer. |
| Tasks (`/tasks`) | Organize tasks under named lists and switch between list, Kanban and matrix views. |
| Notes (`/notes`) | Write, search and organize notes. |
| Sticky Notes (`/sticky-notes`) | Edit, color and pin text on an independent board. |
| Habits (`/habits`) | Check off today’s routines and correct the last seven days. |
| Planner (`/planner`) | Schedule tasks, projects and reminders. |
| Ask AI (`/ask-ai`) | Chat with a local Ollama model or search notes without a model. Chat history lasts until reload or New chat. |
| Settings (`/settings`) | Manage preferences, backups and optional encrypted sync. |

On mobile, open **Menu** for Habits, Planner, Ask AI and Settings. Older sticky notes are copied automatically on the first workspace visit after upgrade. Originals stay in Notes. Task lists sync with Tasks. Sticky Notes has its own sync checkbox.

## Offline use

Open the production site once while online and let it finish loading. The service worker caches the app interface, including the workspace routes. Install it from your browser or bookmark `/today`. Use the same site address and browser profile each time. Encrypted records and recovery copies live in IndexedDB. Clearing site data removes local records, so keep a backup.

Editing, search, planning, timers and exports work offline. Account actions, device sync and remote media need a connection. Local AI needs a running model on your device. When you reconnect with the workspace open, enabled sync resumes. If your session expired, sign in again to sync.

## Deploy on Vercel

Use the repository root as the Vercel project root. [vercel.json](vercel.json) builds the frontend into `frontend/build` and keeps `/api` on the same origin. The Node.js functions under [api](api) handle accounts and encrypted sync. MongoDB Atlas is the only cloud data store.

Set these server environment variables on Vercel. Use the same database name and signing secret across deployments.

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | Atlas connection string with access to the LifeOS database |
| `DB_NAME` | Database name, defaults to `lifeos` |
| `JWT_SECRET` | Private random signing secret for account sessions |

Allow the deployment to reach Atlas. The database user needs permission to read and write records and create indexes. Keep secrets out of the frontend. The optional public `REACT_APP_SITE_URL` sets the canonical site address and sitemap. After deploying, check `/api/health` and test sign-in and sync with a test account. Site access without sync does not require a database connection.

For existing accounts on the same database, sign in again if prompted. Earlier password hashes are upgraded after successful login. Keep your existing sync password. A different browser profile, domain or desktop app has separate local storage. Export from the original workspace and restore in Settings if moving local-only records.

## Local development

Use a current Node.js LTS release. From the repository root run

```sh
npm ci
npm test
cd frontend
npm ci --legacy-peer-deps
npm test -- --watchAll=false --runInBand
npm run build
```

Run `npm start` in `frontend` for UI development. On Windows, **Start LifeOS.cmd** opens the local UI on port 3011. This development server is for local work. Test the service worker with a production build on HTTPS or localhost. To run the same API functions locally, use the Vercel CLI from the project root with an ignored `.env.local` based on [.env.example](.env.example) and a separate test database.

## License

MIT
