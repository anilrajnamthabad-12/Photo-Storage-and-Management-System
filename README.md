# LuminaVault — Photo Storage & Management System

A full-stack, business-level **Photo Storage and Management Platform** built with **HTML5, CSS3, Vanilla JavaScript**, **Python Flask**, **SQLAlchemy** (SQLite for immediate local run; MySQL & PostgreSQL ready), and **Pillow** image processing.

Every photo is stored permanently on private server storage (or AWS S3 in production) — never in browser `localStorage` — and served strictly through authenticated, ownership-verified backend routes.

---

## Features

- **Secure Authentication & Session Management**
  - Dedicated Login (`/login`) and Customer Registration (`/register`) pages
  - **bcrypt** password hashing (configurable work factor)
  - Show/Hide password toggle
  - Complete **Forgot Password / Reset Password** flow with SHA-256 hashed, expiring, single-use reset tokens (SMTP-ready + local dev token display)
  - HttpOnly, SameSite=Lax server sessions
  - **CSRF token protection** on all mutating API endpoints
  - Sliding-window login rate limiting to mitigate brute-force attempts
  - Strict page and API protection (`401` on unauthorized API calls, redirect to `/login` on protected pages)
  - Safe logout flow with confirmation dialog
- **Customer Profile Management**
  - View & edit Full Name, Username, Phone Number, Email Address, and Complete Address
  - Upload, auto-crop (320×320 WEBP), view, and remove Profile Picture
  - Read-only Account Creation Date and Customer ID
- **Executive Dashboard**
  - Welcome message with username
  - Live KPI cards: Total Photos, Total Folders, Storage Used (with quota bar), Available Space
  - Recently Uploaded Photos grid with instant full-screen Lightbox
  - Recently Accessed Folders list (tracked via `last_accessed_at`)
  - Quick Upload & Create Folder shortcuts + Customer Profile summary card
- **Folder Management System**
  - Create folders with **strictly one folder creation per action** (enforced client- & server-side)
  - Unlimited folders subject to storage quota
  - Case-insensitive duplicate name prevention per user
  - Open folders to browse, search, filter, and manage their photo collections
  - Rename folders and delete folders with option to **delete photos permanently OR move them safely to another folder**
  - Folder photo counts, total folder size, creation date, search, and sorting (name, date, photo count, recently accessed)
- **Multi-Photo Upload & Scalable Gallery**
  - Drag-and-drop or browse multi-photo uploads (**JPG, JPEG, PNG, WEBP**)
  - Live thumbnail previews, editable display names, and per-file removal **before** uploading
  - Real-time batch upload progress bar via `XMLHttpRequest`
  - Strict server-side extension **and** Pillow binary integrity verification
  - Auto EXIF orientation fix and fast WEBP thumbnail generation (`480×480`)
  - **Server-side pagination** + native lazy loading (`loading="lazy"`) for thousands of photos
  - Search photos by name, filter by folder / format / upload date range, sort by date / name / size
  - Full-screen **Lightbox** with zoom, keyboard navigation (`←`, `→`, `Esc`), details sidebar, rename, move, download, and delete
  - Individual downloads + **Bulk ZIP download** streamed from server
  - Bulk select, bulk move between folders, and bulk delete with confirmation dialogs
- **Settings & Storage Analytics**
  - Storage usage breakdown by **file format** and **top folders**
  - Change password form
  - Executive Light & Midnight Dark theme toggle
  - Configurable gallery pagination size (12 / 24 / 48 / 72 photos per page)
  - Export account/folder/photo metadata as JSON
- **Secure Share Links**
  - Generate read-only reference links (`/share/<token>`) for any **folder** or **single photo** without sharing your login credentials
  - Optional passcode protection, expiration (1 / 7 / 30 days / never), and toggle for View Only vs Allow Download
  - Manage all links on `/shares` (track view counts, status, revoke instantly, or delete link without affecting stored photos)

---

## Project Structure

```text
luminavault/
├── .env.example                 # Environment variable template
├── .gitignore
├── requirements.txt
├── README.md
├── database/
│   ├── schema_mysql.sql         # MySQL 8.0+ DDL
│   ├── schema_postgresql.sql    # PostgreSQL 14+ DDL
│   └── schema_sqlite.sql        # SQLite 3 DDL (local dev default)
├── backend/
│   ├── app.py                   # Flask app factory, page routes, security headers
│   ├── config.py                # Env-driven configuration
│   ├── models.py                # SQLAlchemy ORM (users, folders, photos, password_reset_tokens)
│   ├── security.py              # bcrypt, CSRF, auth decorators, rate limiter, validators
│   ├── storage.py               # LocalStorageBackend + S3StorageBackend adapter
│   ├── manage.py                # CLI: init-db, create-user
│   ├── routes/
│   │   ├── auth.py              # /api/auth/*
│   │   ├── profile.py           # /api/profile/*
│   │   ├── dashboard.py         # /api/dashboard/*
│   │   ├── folders.py           # /api/folders/*
│   │   └── photos.py            # /api/photos/*
│   ├── utils/
│   │   └── images.py            # Pillow image validation, EXIF transpose & thumbnails
│   └── storage/                 # Created at runtime (private, outside public assets)
│       ├── uploads/
│       ├── thumbnails/
│       └── avatars/
└── frontend/
    ├── pages/
    │   ├── login.html
    │   ├── register.html
    │   ├── dashboard.html
    │   ├── folders.html
    │   ├── gallery.html
    │   ├── upload.html
    │   ├── profile.html
    │   └── settings.html
    └── assets/
        ├── css/
        │   ├── style.css
        │   ├── auth.css
        │   └── gallery.css
        └── js/
            ├── api.js
            ├── ui.js
            ├── auth.js
            ├── dashboard.js
            ├── folders.js
            ├── gallery.js
            ├── upload.js
            ├── profile.js
            └── settings.js
```

---

## Database Schema

All tables use proper primary keys, foreign keys (`ON DELETE CASCADE`), unique constraints, and performance indexes:

- **`users`**: `user_id` (PK), `full_name`, `username` (UNIQUE), `password_hash`, `phone_number`, `email` (UNIQUE), `address`, `profile_picture`, `storage_quota_bytes`, `created_at`
- **`folders`**: `folder_id` (PK), `user_id` (FK → `users`), `folder_name`, `last_accessed_at`, `created_at` (`UNIQUE(user_id, folder_name)`)
- **`photos`**: `photo_id` (PK), `folder_id` (FK → `folders`), `user_id` (FK → `users`), `photo_name`, `original_filename`, `photo_path`, `thumb_path`, `mime_type`, `width`, `height`, `file_size`, `uploaded_at`
- **`password_reset_tokens`**: `token_id` (PK), `user_id` (FK → `users`), `token_hash` (SHA-256), `expires_at`, `used_at`, `created_at`

---

## Quick Start (Local Development)

### 1. Navigate into the project & install dependencies

```bash
cd luminavault
pip install -r requirements.txt
```

### 2. (Optional) Configure `.env`

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

By default, LuminaVault runs immediately with SQLite (`backend/data/luminavault.db`) and private local file storage (`backend/storage/`).

### 3. Run the application

```bash
python -m backend.app
```

Open **http://127.0.0.1:5000** in your browser.

### 4. Create an account

- Click **Create account** on the login page (`/register`) to register your customer profile and sign in immediately, **OR**
- Use the CLI utility:

```bash
python backend/manage.py create-user --username alice --full-name "Alice Rivera" --email alice@example.com
```

---

## Switching to MySQL or PostgreSQL

1. Run the appropriate DDL script from `database/`:
   - MySQL: `mysql -u root -p < database/schema_mysql.sql`
   - PostgreSQL: `psql -U postgres -d luminavault -f database/schema_postgresql.sql`
2. Install the driver:
   - MySQL: `pip install mysql-connector-python`
   - PostgreSQL: `pip install psycopg2-binary`
3. Set `DATABASE_URL` in `.env`:
   - MySQL: `DATABASE_URL=mysql+mysqlconnector://user:password@localhost:3306/luminavault`
   - PostgreSQL: `DATABASE_URL=postgresql://user:password@localhost:5432/luminavault`

---

## Enabling AWS S3 Storage in Production

1. Install `boto3`: `pip install boto3`
2. Update `.env`:
   ```env
   STORAGE_BACKEND=s3
   AWS_S3_BUCKET=your-private-bucket-name
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=your-key-id
   AWS_SECRET_ACCESS_KEY=your-secret-key
   SESSION_COOKIE_SECURE=true
   FLASK_ENV=production
   EXPOSE_RESET_LINK_IN_DEV=false
   ```
3. Run behind a production WSGI server (e.g., `gunicorn "backend.app:app"`) with HTTPS enabled.

---

## Key REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register` | Create customer account |
| `POST` | `/api/auth/login` | Authenticate & start session |
| `POST` | `/api/auth/logout` | End session (CSRF required) |
| `GET` | `/api/auth/me` | Current user & CSRF token |
| `POST` | `/api/auth/forgot-password` | Request password reset token |
| `POST` | `/api/auth/reset-password` | Reset password with token |
| `POST` | `/api/auth/change-password` | Update password while signed in |
| `GET` / `PUT` | `/api/profile` | View / update customer profile |
| `POST` / `GET` / `DELETE` | `/api/profile/avatar` | Upload / serve / remove avatar |
| `GET` | `/api/dashboard/summary` | KPIs, recent photos, recent folders |
| `GET` | `/api/dashboard/storage-analytics` | Storage breakdown by type & folder |
| `GET` | `/api/dashboard/export-metadata` | Download metadata JSON |
| `GET` | `/api/folders` | List/search/sort folders with counts |
| `POST` | `/api/folders` | Create **one** folder |
| `GET` / `PUT` / `DELETE` | `/api/folders/<id>` | Open / rename / delete folder |
| `GET` | `/api/photos` | Paginated, filtered, sorted gallery |
| `POST` | `/api/photos/upload` | Multi-photo upload with validation |
| `GET` / `PUT` / `DELETE` | `/api/photos/<id>` | Metadata / rename & move / delete |
| `GET` | `/api/photos/<id>/file` | Protected full-resolution stream |
| `GET` | `/api/photos/<id>/thumb` | Protected WEBP thumbnail stream |
| `GET` | `/api/photos/<id>/download` | Attachment download |
| `POST` | `/api/photos/bulk-move` | Move multiple photos to a folder |
| `POST` | `/api/photos/bulk-delete` | Permanently delete selected photos |
| `POST` | `/api/photos/bulk-download` | Stream ZIP archive of photos or folder |
