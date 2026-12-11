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
| Staff   | `registry@uni.example`                                     | Registry: students, fees, staff accounts; views assessments |
| Staff   | `academic@uni.example`                                     | Academic: writes, publishes and closes assessments |
| Student | `oliver.bennett@uni.example`                               | Overdue fees, so published results are hidden |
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
| `npm run account -- …` | Manage Registry accounts (see below)          |

## Accounts

There are three roles: **Registry**, **Academic** and **Student**. Nobody manages accounts at their own level, including their own:

- **Registry** accounts are managed only by whoever runs the server, with the setup script:
  ```bash
  npm run account -- create "Sarah Mitchell" registry@uni.example
  npm run account -- reset registry@uni.example
  npm run account -- deactivate registry@uni.example
  npm run account -- reactivate registry@uni.example
  ```
- **Registry** creates **Academic** accounts on the Accounts page, and can reset their passwords and deactivate or reactivate them.
- **Student** logins are created at enrolment. Registry can reset a student's password from their record. Students are never deactivated: a withdrawn student keeps read access to results and fees.

New and reset accounts get a temporary password, shown once, and must choose their own at their next sign-in. Anyone can change their password from their menu, which signs out their other devices. A deactivated account is signed out at once and can't sign in. Accounts are never deleted, and each creation, reset, password change and (de)activation is recorded with who did it and when.

## Results

1. An **academic** opens an assessment's **Marks** tab and enters marks (0–100). The classification (Fail, Pass, Merit, Distinction) updates as they type. Saved marks are **not released** until the academic presses **Publish**.
2. A student with **overdue fees** doesn't see published results. This is checked every time they look, so paying the balance shows them at once. **Registry** can choose **Show results anyway** on the student's record (for a payment plan or a sponsor), which records who and when.
3. **Registry** can also **withhold** a student's results for another reason (academic misconduct, mitigating circumstances, other) and later lift it. While withheld, the academic can't change those marks.
4. The **student** sees what's published under **Results**. Anything hidden shows only "contact the Registry", never the reason.

Changing a published mark takes it back to unreleased until it's published again. Classifications are never stored; they're always worked out from the score.

## Dashboard

The staff dashboard lists what needs attention, for the signed-in role:

- **Registry:** students with **overdue fees** (most days overdue first, with amount and days; withdrawn students stay on it) and students with **results withheld**, with the reasons.
- **Academic:** **deadlines in the next 7 days** (with how many have handed in), work **awaiting marking** after the deadline, **marks not published**, and **late work** from the last 14 days.

Every item links to the record or assessment it's about. Balances are worked out on every load, so a payment shows up at once.

## Future scope

- **Email the sign-in instead of showing it.** Today Registry sees a temporary password once (after enrolling, creating an academic, or a reset) and hands it over. With an email service, an "Email sign-in link" button would send the student a one-time link (valid for a day, single use) to set their own password. The link is sent instead of the password itself, so no working password ever sits in an inbox. The same button would replace a forgotten password.
- **Academics limited to their own modules.** Any academic can work on any module. Module tutors (academic ↔ module) would narrow assessments and marking to their own modules.
- **Refund a credit.** An overpaid account shows as "in credit", but paying the money back isn't recorded yet. A refund entry (amount, date, reference) would reduce the credit, with the same void rule as payments.
- **Instalment plans.** Tuition is one charge with one due date. Splitting it into instalments (e.g. Oct / Jan / Apr, or Student Loan Company portions) would make "overdue" apply to each instalment.
- **Upload straight to storage.** Files go through the app's server, so they're capped at 4 MB (Vercel refuses request bodies over 4.5 MB). Uploading from the browser directly to file storage would lift the cap.
- **Change a deadline, and grant extensions.** Deadlines are set when an assessment is created. Editing them, and per-student extensions that aren't flagged late, are the next steps. A submission's late flag is fixed when it's made, so moving a deadline never rewrites history.
- **Release results by assessment.** Academics publish per assessment and Registry withholds per student (all of that student's marks at once). Withholding a single mark, and exam-board sign-off before publishing, are next.
- **Mark history.** A mark records who entered it and who released or withheld it. An audit trail of every change, and second marking/moderation, are the next steps.
- **Module and degree classification.** Each mark is classified on its own, as the brief asks. Weighted module marks and a final degree classification need credit weightings.
- **Richer briefs.** A brief is plain text (paragraphs, lists and links) plus files. Headings and bold, scheduled publishing, and a comment thread per assessment would make it closer to a full learning platform. Each needs a safe-HTML policy or a notification channel first.
- **Assessments per session.** An assessment belongs to a module, not to a session, so "who should submit" means students on the programme who enrolled before the deadline.
