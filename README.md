# ElderCare

A web app for managing elderly care: elder profiles, caregivers, health logs, medication tracking, care notes, scheduling and billing.

The repo has two parts:

| Folder | What it is | Stack |
|---|---|---|
| [`client/`](client/) | Frontend | React 18, Vite, Tailwind CSS, Redux Toolkit, React Router |
| [`server/`](server/) | REST API | Node.js, Express, MongoDB (Mongoose), JWT auth |

Other services: **Cloudinary** for image uploads, **Gmail SMTP** (Nodemailer) for password reset emails.

## Features

- **Accounts:** register, log in (with "remember me"), update your profile, change or reset your password, deactivate your account
- **Forgot password:** emailed reset link that works once and expires after 30 minutes. Resetting signs the user out on every device and sends a confirmation email
- **Elders:** register and edit elder profiles, medical details, emergency contacts, care preferences and photos
- **Caregivers:** manage caregivers, their status and which elders they're assigned to
- **Health logs:** record vitals and medications, with charts for blood pressure, medication adherence and recent alerts
- **Notes:** per-elder care notes you can search
- **Scheduler:** calendar of care events
- **Billing** pages

## Getting started

### Requirements

- Node.js 18 or newer
- A MongoDB database (for example a free MongoDB Atlas cluster)
- A Cloudinary account (for photo uploads)
- A Gmail account with 2-Step Verification on (for password reset emails)

### 1. Install

```bash
git clone <repo-url>
cd ElderCare

cd server && npm install
cd ../client && npm install
```

### 2. Set environment variables

Copy the example files and fill them in:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**`server/.env`**

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API port. Default `5500` |
| `DEV_URL` | Yes | Frontend address allowed by CORS, e.g. `http://localhost:5173` |
| `CLIENT_URL` | No | Frontend address used in email links. Defaults to `DEV_URL` |
| `DATABASE_URL` | Yes | MongoDB connection string |
| `JWT_SECRET_KEY` | Yes | Long random string used to sign login tokens |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |
| `GMAIL_USER` | For emails | Gmail address that sends emails |
| `GMAIL_APP_PASSWORD` | For emails | 16-letter Gmail [app password](https://myaccount.google.com/apppasswords) (not your normal password) |
| `GMAIL_FROM_EMAIL` | No | "From" address. Defaults to `GMAIL_USER` |
| `GMAIL_FROM_NAME` | No | "From" name. Default `ElderCare` |
| `PASSWORD_RESET_TTL_MINUTES` | No | How long reset links last. Default `30` |

To generate a `JWT_SECRET_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

**`client/.env`**

| Variable | Description |
|---|---|
| `VITE_API_URL` | API base URL, e.g. `http://localhost:5500/api`. If unset, the client uses the deployed backend |

> `.env` files are git-ignored. Never commit real credentials.

### 3. Run

In two terminals:

```bash
# Terminal 1: API on http://localhost:5500
cd server
npm run server     # with auto-reload (nodemon)
# or: npm start

# Terminal 2: frontend on http://localhost:5173
cd client
npm run dev
```

When the server starts you should see:

```
Success db connection
Server listening on port 5500
[mailer] Gmail SMTP ready (you@gmail.com)
```

If the mailer line says `verification failed`, check the Gmail settings (see [Troubleshooting](#troubleshooting)).

## Scripts

| Folder | Command | What it does |
|---|---|---|
| `server` | `npm run server` | Start the API with nodemon |
| `server` | `npm start` | Start the API with node |
| `client` | `npm run dev` | Start the Vite dev server |
| `client` | `npm run build` | Production build into `client/dist` |
| `client` | `npm run preview` | Serve the production build locally |
| `client` | `npm run lint` | Run ESLint |

## API overview

Everything is under `/api`. Protected routes need the `authToken` cookie that login sets.

| Prefix | Covers |
|---|---|
| `/api` | Auth: `register`, `login`, `logout`, `verifyToken`, profile, `updatePassword`, `deactivate`, `forgot-password`, `reset-password/:token` |
| `/api/elders` | Elder profiles, medical info, emergency contacts, care preferences, caregiver assignment |
| `/api/caregivers` | Caregiver CRUD and status |
| `/api/elderHealthLog` | Health logs, blood pressure, medication adherence, alerts |
| `/api/elderNotes` | Care notes |
| `/api/events` | Scheduler events |

### Password reset flow

1. `POST /api/forgot-password` with `{ email }`. It always returns the same message, so nobody can use it to find out which emails are registered. If the account exists, it emails a link to `CLIENT_URL/reset-password/<token>`.
2. `GET /api/reset-password/:token` checks the link before the form is shown.
3. `POST /api/reset-password/:token` with `{ password, confirmPassword }` sets the new password, makes the link unusable, signs the user out everywhere and sends a confirmation email.

Only a hash of the reset token is stored. Requests are rate-limited: 5 reset emails per IP every 15 minutes, and one per account per minute.

## Project structure

```
ElderCare/
├── client/
│   ├── src/
│   │   ├── pages/          # Route-level pages (Account, Billing, landing, ...)
│   │   ├── components/     # Feature components (ElderCareManager, CareGivers, healthLog, ...)
│   │   ├── Routes/layout/  # Layout and auth guard (RequireAuth)
│   │   ├── features/       # Redux slices
│   │   ├── app/            # Redux store
│   │   └── utils/api.js    # Axios instance (reads VITE_API_URL)
│   └── netlify.toml
└── server/
    ├── index.js            # App entry: middleware, routes, DB connection
    ├── routes/             # Express routers
    ├── controllers/        # Route handlers
    ├── models/             # Mongoose schemas
    ├── middleware/         # JWT verification, rate limiting
    └── utils/              # Mailer and email templates
```

## Deployment

The frontend is set up for **Netlify** (`client/netlify.toml`) and the API is set up to run on a Node host such as **Render**.

**Frontend (Netlify)**
- Base directory: `client`, build command: `npm run build`, publish directory: `dist`
- Set `VITE_API_URL` to your deployed API URL, e.g. `https://your-api.onrender.com/api`

**API (Render or similar)**
- Root directory: `server`, build command: `npm install`, start command: `npm start`
- Set every variable from `server/.env`, with these changes:
  - `DEV_URL`: your deployed frontend URL, otherwise CORS blocks it
  - `CLIENT_URL`: your deployed frontend URL, otherwise email links point to localhost

## Troubleshooting

**`535-5.7.8 Username and Password not accepted`**: Gmail rejected the login.
- `GMAIL_APP_PASSWORD` must be a 16-letter app password, not your Gmail password. Spaces are fine.
- 2-Step Verification must be on for the account.
- The app password has to be created while signed into the same account as `GMAIL_USER`.
- Changing the Google account password cancels existing app passwords. Create a new one.

**The frontend can't reach the API, or you see CORS errors**: make sure `VITE_API_URL` points at the running server and `DEV_URL` exactly matches the frontend's address (protocol and port included).

**Reset links open the wrong site**: set `CLIENT_URL` on the server.
