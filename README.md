# FoodForThought

FoodForThought is a web-based database application for volunteer-run food banks, built for CPSC 471 (Database Management Systems) at the University of Calgary. It tracks the whole workflow from donation intake to hamper delivery. Staff, volunteers, households and donors each sign in to their own portal.

The app has three parts:

| Folder | What it is | Runs on |
| --- | --- | --- |
| `db/` | MySQL scripts: tables, stored procedures, a nightly event and sample data | MySQL, port 3306 |
| `server/` | Express REST API | http://localhost:3000 |
| `client/` | React website (Vite) | http://localhost:5173 |

## What you need

Install these first. Each check command should print a version number.

| Tool | Version | Check |
| --- | --- | --- |
| [Git](https://git-scm.com/downloads) | any | `git --version` |
| [Node.js](https://nodejs.org/) (includes npm) | 22.13 or newer | `node --version` |
| [MySQL Server](https://dev.mysql.com/downloads/mysql/) | built and tested on 26.10 | `mysql --version` |

MySQL notes:

- **macOS:** `brew install mysql`, then `brew services start mysql`. The root account has no password.
- **Windows:** use the MySQL Installer and remember the root password you choose. Add the MySQL `bin` folder (for example `C:\Program Files\MySQL\MySQL Server 26.10\bin`) to your `PATH`, then open a new terminal so `mysql` is found.
- **Linux:** if `mysql -u root -p` is refused, your root account signs in through the system: put `sudo` in front of the two `mysql` commands in step 2.

## 1. Get the code

```bash
git clone https://github.com/mohammeds123/foodforthought.git
```

```bash
cd foodforthought
```

Without Git, use **Code → Download ZIP** on the GitHub page, unzip it and open a terminal in the unzipped folder.

Run every command below from this `foodforthought` folder unless a step says `cd` somewhere else.

## 2. Create the database

Make sure MySQL is running. Each command asks for the MySQL root password; press Enter if root has no password.

```bash
mysql -u root -p -e "source db/00_create_database.sql"
```

```bash
mysql -u root -p -e "source db/01_foodforthought.sql"
```

The first script creates the `foodforthought` database and the app's MySQL account (`fft_app`, password `change-me`). The second creates the tables, stored procedures, nightly event and sample data. It finishes without any output.

## 3. Configure the server

Copy the example settings file.

macOS, Linux or Windows PowerShell:

```bash
cp server/.env.example server/.env
```

Windows Command Prompt:

```bat
copy server\.env.example server\.env
```

Open `server/.env` in a text editor and fill in these two lines:

```ini
DB_PASSWORD=change-me
SESSION_SECRET=any-long-random-text-you-make-up
```

If your MySQL root account has a password, also put it after `DB_ADMIN_PASSWORD=`. Only `npm run db:reset` and `npm test` use it. Leave the other lines as they are.

## 4. Start the server

Open a terminal in the `foodforthought` folder:

```bash
cd server
```

```bash
npm ci
```

```bash
npm run dev
```

You should see `Server listening on http://localhost:3000`. Keep this terminal open. To check the server can reach the database, open http://localhost:3000/api/health in your browser. It should show `{"ok":true}`.

## 5. Start the website

Open a **second** terminal in the `foodforthought` folder:

```bash
cd client
```

```bash
npm ci
```

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

## 6. Sign in

There are no passwords. Choose a role, then enter one of the sample accounts:

| Role | Email |
| --- | --- |
| Staff | `jordan@fft.local` or `sam@fft.local` |
| Volunteer | `riley@example.com` or `morgan@example.com` |
| Household | `taylor@example.com` or `chris@example.com` |
| Donor | `give@example.org` or `amina@example.com` |

Use **Sign out** in the header to switch roles.

## Next time

MySQL must be running. Then start the server (`cd server` → `npm run dev`) and the website (`cd client` → `npm run dev`) in two terminals, as in steps 4 and 5. You don't need to repeat steps 1–3 or `npm ci`.

## Other commands

| Task | Folder | Command |
| --- | --- | --- |
| Reset the database to the sample data (erases your changes) | `server/` | `npm run db:reset`, or run the second command in step 2 again |
| Run the server tests (they also reset the database) | `server/` | `npm test` |
| Check the client code | `client/` | `npm run lint` |
| Build the client for production | `client/` | `npm run build` |

## Troubleshooting

When something fails, the browser usually shows only `Internal server error`. The real cause is printed in the server terminal from step 4.

| Problem | Fix |
| --- | --- |
| `mysql: command not found` or "not recognized" | MySQL's `bin` folder is not on your `PATH`. Add it, then open a new terminal. |
| `Can't connect to local MySQL server`, or `ECONNREFUSED` in the server terminal | MySQL is not running. Start it (macOS: `brew services start mysql`; Windows: start the MySQL service in Services). |
| Server terminal: `Access denied for user 'fft_app'` | `DB_PASSWORD` in `server/.env` must be `change-me`, and the first command in step 2 must have run. |
| Server terminal: `Table 'foodforthought.STAFF' doesn't exist` | Run the second command in step 2. |
| Server terminal: `secret option required for sessions` | Set `SESSION_SECRET` in `server/.env`. |
| The sign-in page says `Account not found` | The role does not match the email. Use a pair from the table in step 6. |
| The sign-in page says `The server is not responding` | The server from step 4 is not running. |
| `npm run dev` in `client/` complains about the Node.js version | Install Node.js 22.13 or newer. |
| Port `3000` or `5173` is already in use | Another copy of the server or website is still running. Stop it with Ctrl+C in its terminal. |

After editing `server/.env`, stop the server with Ctrl+C and run `npm run dev` again.

## Browsing the database in VS Code (optional)

Install the **SQLTools** and **SQLTools MySQL/MariaDB/TiDB** extensions. The connections are already set up in `.vscode/settings.json`: open the SQLTools sidebar and connect to **FoodForThought** (root on `127.0.0.1:33060`). It uses MySQL's X Protocol on port 33060 because SQLTools' default driver cannot sign in to MySQL 26 on port 3306. If your root account has a password, enter it in the connection settings.

## For contributors

Read [ARCHITECTURE.md](ARCHITECTURE.md) before starting an issue. It covers the project's conventions, what is built so far and how pull requests are reviewed.
