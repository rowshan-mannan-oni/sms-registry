# SMS Registry

Student Management System: Registry module. Built with Next.js (App Router), PostgreSQL and Prisma.

> Work in progress. Full documentation (features, design decisions, demo accounts) will be added here.

## Quick start

**Prerequisites:** Node.js 20.19+ and a PostgreSQL database (Docker recommended).

### 1. Choose your database

- **Have Docker?** Use Option A: one command, no configuration.
- **Already have PostgreSQL installed?** Use Option B.

**Option A: Docker**

```bash
cp .env.example .env
docker compose up -d
```

`.env.example` already points at this container, so nothing needs editing.

**Option B: your own PostgreSQL (16+)**

```bash
createdb sms            # or: psql -U postgres -c "CREATE DATABASE sms;"
cp .env.example .env    # then edit DATABASE_URL with your user, password and port
```

### 2. Install and run

```bash
npm install
npm run db:deploy   # create the tables
npm run db:seed     # load demo data (safe to re-run: it resets the data)
npm run dev
```

Open http://localhost:3000. Check the database connection at http://localhost:3000/api/health.

The demo data is generated relative to today's date, so overdue fees, open assessments and upcoming deadlines always look realistic.

### Demo accounts

Every account uses the password **`registry-demo`**.

| Role    | Email                                                      | Notes                                       |
| ------- | ---------------------------------------------------------- | ------------------------------------------- |
| Staff   | `registry@uni.example`                                     | Registry officer: full access               |
| Student | `oliver.bennett@uni.example`                               | Overdue fees, so results are withheld       |
| Student | `amelia.clarke@uni.example`                                | Fully paid, results published               |
| Student | any seeded student: `firstname.lastname@uni.example`       | The seed prints the full list               |

## Environment variables

| Variable       | Description                  | Example                                                |
| -------------- | ---------------------------- | ------------------------------------------------------ |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://sms:sms@localhost:5432/sms?schema=public` |
| `DEMO_LOGINS` | `true` lists the demo accounts on the login page with one-click sign-in. Leave unset where real people sign in. | `true` |

## Scripts

| Command             | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start the development server                     |
| `npm run check`     | Typecheck, lint, format check and unit tests      |
| `npm run db:up`     | Start the Docker database                        |
| `npm run db:seed`   | Reset the demo data                              |
| `npm test`          | Run the unit tests (business rules)              |
| `npm run db:studio` | Browse the database in Prisma Studio             |

## Future scope

- **Email the student their sign-in.** Today staff see a temporary password once, right after enrolling, and hand it over. With an email service, an "Email sign-in link" button would send the student a one-time link (valid for a day, single use) to set their own password. The link is sent instead of the password itself, so no working password ever sits in an inbox. The same button would replace a forgotten password.
- **Students change their password whenever they like**, from an account page: enter the current password, then the new one. All their other sessions are signed out.
- **Refund a credit.** An overpaid account shows as "in credit", but paying the money back isn't recorded yet. A refund entry (amount, date, reference) would reduce the credit, with the same void rule as payments.
- **Instalment plans.** Tuition is one charge with one due date. Splitting it into instalments (e.g. Oct / Jan / Apr, or Student Loan Company portions) would make "overdue" apply to each instalment.
