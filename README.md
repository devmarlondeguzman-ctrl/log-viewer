# Logscope

A private Next.js workspace for managing application log directories and viewing
their plain-text log files.

For production deployment from an existing repository checkout, see
[DEPLOYMENT.md](DEPLOYMENT.md) or the
[Word version](DEPLOYMENT.docx).

## Local setup (XAMPP on Windows)

1. Make sure the XAMPP MySQL service is running.
2. Create the database and tables from the repository root in PowerShell:

   ```powershell
   Get-Content .\database\schema.sql | & C:\xampp\mysql\bin\mysql.exe --protocol=TCP -h localhost -P 3306 -u root
   ```

   The included `.env` is configured for `localhost:3306`, the `root` account,
   an empty MySQL password, and the `sbx_log_viewer` database. If your local
   MySQL credentials differ, update `.env` (or copy `.env.example` to `.env`).

3. Install packages and start the app:

   ```powershell
   npm install
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). On first visit, create
   the administrator account. There are no default login credentials.

For an existing database, rerun `database/schema.sql` to add the administrator
flag, then promote the intended administrator account:

```sql
UPDATE users SET is_admin = TRUE WHERE email = 'YOUR_ADMIN_EMAIL';
```

Only accounts with **User management** page access can manage users. Each
account has a role name and can be granted any combination of:

- **Application list** — add, edit, and delete applications
- **Log Viewer** — browse and read application logs
- **User management** — create and edit accounts and page access

New accounts use the `User` role and can access **Application list** and
**Log Viewer** by default. The first administrator created by the setup script
has access to every page.

## Using the workspace

- Add an application with a name and an absolute directory path on the server.
- Edit or delete applications from **Application list**.
- Open **Log Viewer**, choose an application, then select a file to preview it.
- The viewer lists `.log`, `.txt`, `.out`, and `.err` files directly inside the
  configured folder. Each file preview is limited to 2 MB.

## Page components

The shared navigation and workspace shell live in `app/pages/dashboard/dashboard.tsx`. Each
workspace view is kept in its own folder under `app/pages/`: `applications/`,
`log-viewer/`, `login/`, and `user/`. Shared request helpers and data types are
in `app/pages/shared/`.

Passwords are stored as salted scrypt hashes. Login sessions are signed, stored
in HTTP-only cookies, and expire after seven days. The local `.env` file is
ignored by Git; use a unique `SESSION_SECRET` of at least 32 bytes outside this
local development environment.
