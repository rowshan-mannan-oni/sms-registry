# SMS Registry

Student Management System: Registry module. Built with Next.js (App Router), PostgreSQL and Prisma.

It covers the four areas in the brief, the way a UK university Registry works:

- **Students:** enrolment with an auto-generated student number, search and filters, status changes with a recorded reason and history.
- **Fees:** charges and payments per student, a balance worked out live from the records, and overdue balances flagged on the dashboard.
- **Assessments:** academics write and publish a formatted brief with files; students hand in a PDF or Word file; late work is accepted and flagged. Deadlines can be moved later, and a student can be given an extension. Students and tutors can ask and answer questions under the brief.
- **Results:** a marksheet per assessment, classification, exam-board sign-off, publishing, and withholding per student or per mark; overdue fees hide results automatically.

There are three roles with real sign-in: **Registry** staff, **Academic** staff and **Students**.

Everything is organised **by module**: an academic opens one of their modules, and a student one of their programme's modules, to find its assessments, marks and questions (see [Modules](#modules)).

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
| Staff   | `academic@uni.example`                                     | Academic: teaches the Computer Science and Data Science modules |
| Student | `oliver.bennett@uni.example`                               | Overdue fees, so published results are hidden |
| Student | `amelia.clarke@uni.example`                                | Fully paid, results published               |
| Student | any seeded student: `firstname.lastname@uni.example`       | The seed prints the full list               |

### Troubleshooting

- **Port 5432 is already in use:** another PostgreSQL (a local install or another container) is using the port. Stop it, or change the left-hand port in `docker-compose.yml` (e.g. `"5433:5432"`) and the port in `DATABASE_URL` to match.
- **Authentication failed for user:** the user or password in `DATABASE_URL` doesn't match your database. With Option A, the values in `.env.example` are correct.
- **Pages look unstyled or buttons do nothing:** open the app at `http://localhost:3000`, not your network IP; the dev server only serves its scripts to `localhost`.

## Environment variables

| Variable       | Description                  | Example                                                |
| -------------- | ---------------------------- | ------------------------------------------------------ |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://sms:sms@localhost:5432/sms?schema=public` |
| `DEMO_LOGINS` | `true` lists the demo accounts on the login page with one-click sign-in. Leave unset where real people sign in. | `true` |
| `DIRECT_URL` | Optional. A direct (non-pooled) connection for live notifications, which need `LISTEN`. Set it when `DATABASE_URL` goes through a pooler (e.g. Neon's pooled URL); unset, `DATABASE_URL` is used. | `postgresql://…@ep-xxx.eu-west-2.aws.neon.tech/neondb?sslmode=require` |
| `BLOB_READ_WRITE_TOKEN` | Optional. When set, uploaded files go to a private Vercel Blob store instead of `./uploads` (needed on Vercel, whose disk is read-only). | set by Vercel when a Blob store is connected |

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

## Demo walkthrough

The seed loads 3 programmes, 12 students, fees, assessments, submissions and marks. Each student shows a different case:

| Student | What to look at |
| ------- | --------------- |
| Oliver Bennett | £13,500 overdue (68 days): top of the dashboard's overdue list. His marks are published but hidden from him by the fee hold; sign in as him to see "contact the Registry". |
| Chloe Evans | Withdrawn, but still owes money: stays on the overdue list. |
| Sophie Turner | Card payment reversed and voided, so her fee is overdue again. Marks on the 39/40 boundary (Fail/Pass), awaiting exam board sign-off. Handed in late. |
| Fatima Hussain | Enrolled late: owes the full fee, but it isn't due yet, so she is **not** overdue. |
| James O'Connor | Overpaid: his account is in credit. Missed the Software Project deadline, but has an extension: he can still hand in on time. |
| Mohammed Ali | Scholarship (a negative adjustment) plus a payment of the rest. Merit on the 60 boundary. |
| Thomas Wright | Deferred with a reason; tuition waived, nothing owed. |
| Grace Liu | Fully paid, but results withheld pending mitigating circumstances. |
| Priya Sharma | Paid in two instalments. A mark signed off by the exam board, ready for the academic to publish. |
| Amelia Clarke | Second year, two sessions paid, results published. Asked a question under the Database Design Report, which the tutor answered. |
| Daniel Okafor | Completed last session, paid by a sponsor, final mark published. |
| Ethan Patel | An ordinary enrolled student with no marks yet. |

Suggested path: sign in as **Registry** and start from the dashboard, then Oliver's record (fees, results, the "Show results anyway" switch). Sign in as **Academic**, open **My modules**, then CS4002 Database Systems: look at its Overview, Students and Questions tabs, then open *Database Design Report* from the Assessments tab and enter marks on the Marks tab. As **Registry**, record the exam board's sign-off on the same tab; then, as **Academic**, publish them. Finally sign in as a student to see what they see. The demo academic's bell already has a question and a sign-off waiting, and James O'Connor's has his extension.

## Modules

Modules are the way in to everything about teaching and results.

- **Academics** see **My modules**: the modules the Registry has assigned them. A module's page has four tabs:
  - **Overview:** this module's deadlines in the next 7 days, work awaiting marking, and marks not published.
  - **Assessments:** drafts and open ones in full, closed ones 20 a page; **New assessment** already has the module chosen. Each assessment opens its own page (brief, student work, marks), which links back to the module.
  - **Students:** the programme's enrolled students (and anyone with a mark), each with their mark for every assessment and the **working module mark** (published or not; unpublished marks are labelled). Assessments get short labels (A1, A2…) explained in a key, and a student's marks wrap inside their row, so the table keeps three columns however many assessments a module has.
  - **Questions:** every question and answer on the module's assessments, newest first, 20 at a time, each linking to its thread to answer.
- **Registry** sees every module on the same pages, read-only (no New assessment), and can open student records from the Students tab. It also adds modules (code like CS4003, title, programme, credits) on the **Modules** page.
- **Students** see **My modules**: their programme's modules, with what's left to hand in or the module mark so far. A module's page has its assessments (grouped by what to do first), their published marks and module mark, and the questions on assessments they can see. Their **Overview** keeps the overall (degree) result.
- The old lists (`/staff/assessments`, `/student/assessments`, `/student/results`) redirect to My modules. The APIs are unchanged; `GET /api/modules` now also answers academics, with their own modules.
- Another academic's module, or a module of another programme, answers "not found".

## Notifications

Academics and students have a **bell** in the header with a count, and a **Notifications** page. (The Registry works from its dashboard and has none.)

| Who | Told when |
| --- | --------- |
| Students expected to hand in | an assessment is **published**; its **deadline moves** |
| One student | they're given an **extension**; their **mark is published** (only if they can see it: not under a fee hold) |
| The module's tutors | a student **posts a question**; the exam board **signs off** marks, ready to publish |
| Students who posted in a thread | someone else **replies** in it |

- Each notification is written **in the same transaction** as the change it reports, so a refused or failed action tells nobody, and nobody is told about their own post. The wording and link are worked out when shown, so they follow the assessment's current title.
- **Reminders** are worked out whenever you look, never stored, so they go away by themselves: a student's assessments **due within 48 hours** and not handed in, and an academic's assessments **past their deadline with work to mark**. They count towards the bell.
- Opening a notification marks it read and goes to the assessment (its thread or Marks tab where that's the point); **Mark all as read** clears the rest. The list is newest first, 20 at a time.
- **Instant:** the bell updates the moment a notification arrives or is read, in every open tab, without a reload; the Notifications page adds new ones as they come. A database trigger signals each change with Postgres `NOTIFY`, which is only sent when the change commits, so a refused change still tells nobody. Each server keeps one `LISTEN` connection and passes the signal to that user's open tabs as a server-sent event. The event carries no content: the bell then asks for its count like before.
- The bell also checks on every page change, and every minute for reminders (they change with the clock, not with an event). If the live connection drops, the browser reconnects within seconds and catches up. Each stream closes after 5 minutes and reconnects, so a signed-out or deactivated user stops getting events.
- API: `GET /api/notifications?before=` gives `{ reminders, notifications, older }`, `GET /api/notifications/count` gives `{ count }`, `POST /api/notifications/read` with `{}` marks all read, `GET /api/notifications/:id/open` marks one read and redirects (404 if it isn't yours), and `GET /api/notifications/stream` is the live stream (`text/event-stream`, an event named `changed`).

## Briefs and questions

- An academic writes the brief on its edit page. A small toolbar (Bold, Italic, Heading, Bullets, Numbers, plus Ctrl+B and Ctrl+I) types simple marks around the selected text: `**bold**`, `*italic*`, `## Heading`, `- ` and `1. `. The brief is stored as that plain text and turned into headings, lists, bold, italic and links when shown, so **no HTML is ever stored or rendered**: anything that looks like HTML shows as text.
- Under a published brief, **students who can see it and the module's tutors** can post questions and answers: plain text, up to 2,000 characters, oldest first, tutors marked "Tutor". Everyone on the assessment reads the same thread. Posts can't be edited or deleted. The Registry can read them but not post; withdrawn or deferred students can read but not post; a draft has no thread yet.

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
- **Registry** adds **modules** on the **Modules** page (code like CS4003, title, programme, credits; a code can't be used twice), recording who added each one and when. A new module has no tutor until one is assigned. Each module opens its own page (see [Modules](#modules)).
- **Registry** also assigns each academic to the **modules they teach** (the Modules button on the Accounts page, with a search box that finds modules by code, title or programme; ticked modules stay ticked while the search hides them). An academic sees and works on only those modules' assessments: briefs, student work, marks and their dashboard. Anything else answers "not found". A new academic starts with no modules. In the demo, Business Management (BM4001) has no tutor, so its assessment is hidden from the demo academic until the Registry assigns it.
- **Student** logins are created at enrolment. Registry can reset a student's password from their record. Students are never deactivated: a withdrawn student keeps read access to results and fees.

New and reset accounts get a temporary password, shown once, and must choose their own at their next sign-in. Anyone can change their password from their menu, which signs out their other devices. A deactivated account is signed out at once and can't sign in. Accounts are never deleted, and each creation, reset, password change and (de)activation is recorded with who did it and when.

## Results

1. An **academic** opens an assessment's **Marks** tab and enters marks (0–100). The classification (Fail, Pass, Merit, Distinction) updates as they type. Saved marks are **not released**.
2. The **exam board** approves them: **Registry** records its sign-off on the same tab, with the board's date. The Registry dashboard lists assessments waiting for it.
3. The **academic** presses **Publish**, which releases only signed-off marks. Changing a mark (even a published one) takes it back to unreleased and needs a new sign-off.
4. A student with **overdue fees** doesn't see published results. This is checked every time they look, so paying the balance shows them at once. **Registry** can choose **Show results anyway** on the student's record (for a payment plan or a sponsor), which records who and when.
5. **Registry** can also **withhold** results for another reason (academic misconduct, mitigating circumstances, other), either **all of a student's results** or **a single mark**, from the student's record, and later lift it. While withheld, the academic can't change those marks.
6. The **student** sees what's published on each **module's page**, and the overall result on their Overview. Anything hidden shows only "contact the Registry", never the reason.

Classifications are never stored; they're always worked out from the score.

**Module and degree results.** Each assessment has a **weight** (its share of the module mark, set by the academic on the brief), and each module has **credits**. A module mark is the weighted average of its assessments, rounded, once the weights add up to 100% and every mark is published; until then the module shows how much is counted so far. The overall result is the credit-weighted average of the completed modules, marked provisional until all are complete. **Every module must be passed**: a failed module makes the overall a Fail. Both use the same bands as single marks. Only published marks count, never withheld ones. Students see module marks on **My modules** and each module's page, and the overall result on their **Overview** (counting only what they can see, so nothing under a fee hold); academics see working module marks on a module's **Students** tab; Registry sees it on the student's record, from all published marks. A module's weights can't add up to more than 100%.

**Mark history.** Every change to a mark is recorded: entered, changed (old and new score), cleared, signed off (with the board's date), published, withheld (with the reason) and lifted, each with who did it and when. Staff see it under **History** on the assessment's Marks tab (newest first, 20 at a time), and per mark on the student's record. The history can't be edited or deleted: the database refuses any change to it.

## Dashboard

The staff dashboard lists what needs attention, for the signed-in role:

- **Registry:** students with **overdue fees** (most days overdue first, with amount and days; withdrawn students stay on it), students with **results withheld**, with the reasons, and assessments **awaiting exam board sign-off**.
- **Academic:** **deadlines in the next 7 days** (with how many have handed in), work **awaiting marking** after the deadline, **marks not published** (how many are signed off and ready), and **late work** from the last 14 days.

Every item links to the record or assessment it's about. Balances are worked out on every load, so a payment shows up at once.

## Long lists

Some lists only ever grow: every mark change adds a history row, every question adds a comment, and closed assessments and staff accounts pile up year after year. None of them loads in full:

- **Logs (mark history, comments)** come 20 at a time with **Newest / Older** links. The link carries the id of the last row shown (`?history=` and `?comments=` on the page, `?before=` on the API), so a new entry never shifts a page or shows a row twice, and each page costs the same however long the log gets. An id from another assessment is ignored. Comments show the newest 20, oldest first so the conversation reads down, and the form to post is on the newest page.
- **Archives (a module's closed assessments, staff accounts, modules)** have numbered pages of 20 (`?page=`). Drafts and open assessments stay in full above the closed ones: they're the current work.
- **A module's questions** and **your notifications** come 20 at a time, newest first, the same cursor way (`?before=`).
- **The dashboard** shows the first 10 of each list, with "Show all N" to expand that one list.

The APIs return the same pages: `GET /api/assessments?page=` gives `{ current, closed, closedPaging }`, `GET /api/staff-accounts?page=` and `GET /api/modules?page=` give `{ accounts | modules, total, page, pageCount, pageSize }`, and the history and comments routes give `{ events, older }` and `{ comments, earlier }`, where the second field is the id to pass as `before` (or null at the end).

Some lists stay whole because something else bounds them: a student's own records (status history, fees, assessments, results), an assessment's marksheet and student work, and a module's Students tab grow with one student or one cohort, not over time. Old sessions are deleted at each sign-in.

## Design decisions and assumptions

**UK higher education conventions.** Where the brief is explicit, the brief wins; UK practice fills the gaps.

- Sessions run September to August and are written `2026/27`. The year in a student number (`SMS-2026-0001`) is the intake year and never changes.
- Tuition depends on the programme **and fee status** (Home or International), and is charged once per session.
- Money is in GBP. Deadlines are entered and shown in **UK time** (GMT or BST), so a 12:00 deadline means 12:00 in London all year.
- Classification follows the brief: Pass from 40, Merit from 60, Distinction from 70. (UK undergraduate degrees use First/2:1/2:2/Third; bands like these are typical of taught postgraduate programmes.)

**Fees**

- The balance is never stored: it's worked out from the charges and payments on every request, so it can't drift.
- **Overdue** means the part of the balance whose due date has passed, not everything owed. A student who owes money that isn't due yet isn't overdue. Payments and credits are applied to the oldest charge first.
- Money is stored as whole pence, so there are no rounding errors.
- Nothing financial is deleted. A wrong payment is **voided** with a reason, and a payment reference can't be used twice among active payments.

**Submissions**

- Only enrolled students on the assessment's programme can hand in. Files are checked by content, not just the extension, and capped at 4 MB.
- Before the deadline a student can replace their file. After it, a first submission is accepted and flagged late, but on-time work is never replaced by late work. Lateness is fixed when the work arrives, using the server's clock.

**Deadlines and extensions**

- The academic can **move a published assessment's deadline**, but only **later**, and only to a time in the future (also after it has passed, to let everyone hand in). Students see "Deadline moved later". Nobody is caught out by an earlier deadline.
- The academic can give **one student an extension** on their own modules, with an optional reason that only staff see. Work handed in before the student's own deadline isn't late, and they can replace it until then. Granting again can only move it later.
- A student's deadline is the later of the assessment's and their extension, so moving the assessment's deadline never shortens an extension.
- **History is never rewritten:** a submission's late flag is fixed when it arrives. Moving a deadline or granting an extension afterwards doesn't change it; a new version handed in before the new deadline is on time.

**Results**

- Marks are provisional until the exam board signs them off (recorded by the Registry) and the academic publishes them. Changing a mark clears its sign-off, so a corrected published mark is hidden again until it's signed off and republished. A database rule makes sure nothing is published without a sign-off.
- The Registry withholds per student (as the brief asks) or per mark. Lifting a student's withhold lifts all of their withheld marks.
- Overdue fees hide published results automatically, checked whenever the student looks, so paying the balance shows them at once. The Registry can show them anyway for one student, and can withhold results for other reasons. Students never see the reason.
- Classifications are calculated from the score, never stored.

**Integrity**

- Every change that matters records who made it and when (status changes, payments, voids, marks, withholds, account changes).
- Key rules are also database `CHECK` constraints, so they hold even outside the app.
- Two people changing the same thing at once can't silently overwrite each other: the second gets a clear "this has changed, reload" (409).
- Every API error has the same shape, `{ error: { code, message, fields? } }`, with the right status code.

## Data model

19 tables. Two diagrams keep it readable: the records themselves, then the accounts and who did what. Each table shows its key fields only; most tables also have an `id` and a creation time (`ModuleTutor` is keyed by module and tutor, `StudentNumberCounter` by year). The full schema, with a comment on each field, is in [`prisma/schema.prisma`](prisma/schema.prisma).

### Records: students, fees, teaching and results

```mermaid
erDiagram
  Programme ||--o{ Module : offers
  Programme ||--o{ Student : enrols
  Module ||--o{ ModuleTutor : taught_by
  Module ||--o{ Assessment : has
  Student ||--o{ StatusChange : status_history
  Student ||--o{ FeeCharge : owes
  Student ||--o{ Payment : pays
  Student ||--o{ Submission : hands_in
  Student ||--o{ Extension : is_given
  Student ||--o{ Mark : receives
  Student ||--o{ MarkEvent : mark_history
  Assessment ||--o{ AssessmentAttachment : brief_files
  Assessment ||--o{ AssessmentComment : thread
  Assessment ||--o{ Submission : receives
  Assessment ||--o{ Extension : allows
  Assessment ||--o{ Mark : marked_in
  Assessment ||--o{ MarkEvent : mark_history
  Assessment ||--o{ Notification : about

  Programme {
    string code UK
    string name
    int durationYears
    int homeFeePence
    int internationalFeePence
  }
  Module {
    string code UK "e.g. CS4002"
    string title
    string programmeId FK
    int credits "over 0"
  }
  ModuleTutor {
    string moduleId PK, FK
    string userId PK, FK "an academic"
  }
  Student {
    string studentNumber UK "SMS-2026-0001"
    string fullName
    string email UK
    string programmeId FK
    string academicYear "2026/27"
    enum feeStatus "HOME, INTERNATIONAL"
    enum status "ENROLLED, DEFERRED, WITHDRAWN, COMPLETED"
    datetime feeHoldWaivedAt "show results anyway"
  }
  StudentNumberCounter {
    int year PK "intake year"
    int lastNumber
  }
  StatusChange {
    string studentId FK
    enum fromStatus "null at enrolment"
    enum toStatus
    string reason
  }
  FeeCharge {
    string studentId FK
    enum type "TUITION, ADJUSTMENT, OTHER"
    int amountPence "negative = discount"
    date dueDate
  }
  Payment {
    string studentId FK
    int amountPence
    date paidOn
    string reference UK "among active payments"
    enum method
    datetime voidedAt "voided, never deleted"
    string voidReason
  }
  Assessment {
    string moduleId FK
    string title
    datetime deadline "only moves later"
    enum status "DRAFT, OPEN, CLOSED"
    string instructions "plain text, never HTML"
    int weight "1-100 percent of the module"
    datetime publishedAt
  }
  AssessmentAttachment {
    string assessmentId FK
    string fileName
    string storageKey UK
  }
  AssessmentComment {
    string assessmentId FK
    string authorId FK
    string body "1-2000 chars"
  }
  Submission {
    string studentId FK "one per student"
    string assessmentId FK "and assessment"
    string storageKey
    datetime submittedAt
    boolean isLate "fixed on arrival"
    int attemptCount
  }
  Extension {
    string studentId FK "one per student"
    string assessmentId FK "and assessment"
    datetime deadline
    string reason "staff only"
  }
  Mark {
    string studentId FK "one per student"
    string assessmentId FK "and assessment"
    int score "0-100"
    enum status "DRAFT, PUBLISHED, WITHHELD"
    datetime signedOffAt "exam board"
    date boardDate
    enum withheldReason
  }
  MarkEvent {
    string studentId FK
    string assessmentId FK
    enum action "ENTERED ... LIFTED"
    int fromScore
    int toScore
    string actorId FK
  }
  Notification {
    string userId FK "recipient"
    string assessmentId FK
    enum kind
    datetime readAt "null = unread"
  }
```

`StudentNumberCounter` stands alone: one row per intake year, incremented in the enrolment transaction so two enrolments can't get the same number.

### Accounts, and who did what

```mermaid
erDiagram
  Student ||--o| User : signs_in_as
  User ||--o{ Session : signed_in_on
  User ||--o{ AccountEvent : account_history
  User ||--o{ ModuleTutor : teaches
  User ||--o{ AssessmentComment : writes
  User ||--o{ Notification : receives

  User {
    string email UK "lowercased"
    string passwordHash "scrypt"
    enum role "REGISTRY, ACADEMIC, STUDENT"
    string name "staff only"
    string studentId UK, FK "students only"
    boolean mustChangePassword
    datetime deactivatedAt "staff only"
  }
  Session {
    string id PK "SHA-256 of the cookie token"
    string userId FK
    datetime expiresAt
  }
  AccountEvent {
    string userId FK "the account"
    string actorId FK "who did it"
    enum action "CREATED, PASSWORD_RESET ..."
    datetime at
  }
```

A user is a staff member (with a name) or a student's login (linked to their record), never both: a CHECK enforces it. Besides the links above, a staff user is recorded as the person behind most changes. These "who" columns point to `User`:

| Table | Who is recorded |
| ----- | --------------- |
| `Student` | `feeHoldWaivedById`: who chose "Show results anyway" |
| `StatusChange` | `changedById` |
| `FeeCharge` | `createdById` (null for the automatic tuition charge) |
| `Payment` | `recordedById`, `voidedById` |
| `Module` | `createdById` |
| `ModuleTutor` | `assignedById` |
| `Assessment` | `deadlineMovedById` |
| `Extension` | `grantedById` |
| `Mark` | `enteredById`, `signedOffById`, `decidedById` (published, withheld or lifted) |
| `MarkEvent` | `actorId` (append-only: a trigger refuses UPDATE and DELETE) |
| `AccountEvent` | `actorId` (null for the setup script and the seed) |
| `Notification` | `actorId`: whose post it reports, for comment notifications |

All of these use RESTRICT, so a user who appears in the records can't be deleted (accounts are deactivated instead). Only sessions are deleted along with their user.

## Data flow

How information moves through the system, from the outside in. Each level zooms into the one before. Shapes: a **rectangle** is someone outside the system, a **rounded box** is a process (something the app does), a **cylinder** is a data store (database tables, or the upload folder).

### Level 0: the system and the people who use it

```mermaid
flowchart LR
  ADM[Server admin]
  REG[Registry staff]
  ACA[Academic staff]
  STU[Student]
  SMS(("SMS Registry"))

  ADM -- "Registry accounts (setup script)" --> SMS
  REG -- "enrolments, status changes, charges, payments, voids,<br/>modules, tutor assignments, sign-offs, withholds" --> SMS
  SMS -- "student records, balances, overdue list,<br/>results, temporary passwords" --> REG
  ACA -- "briefs, files, deadlines, extensions,<br/>marks, publish, answers" --> SMS
  SMS -- "student work, marksheets, questions,<br/>to-do lists, notifications" --> ACA
  STU -- "work handed in, questions,<br/>own password" --> SMS
  SMS -- "briefs, deadlines, fees,<br/>published results, notifications" --> STU
```

### Level 1a: inside the system, records and money

```mermaid
flowchart LR
  ADM[Server admin]
  REG[Registry staff]
  ANY[Any user]
  STU[Student]

  P1("1. Sign in and accounts")
  P2("2. Enrol and keep student records")
  P3("3. Fees")
  P4("4. Modules and tutors")

  D1[("D1 Users, Sessions, AccountEvents")]
  D2[("D2 Students, StatusChanges, StudentNumberCounter")]
  D3[("D3 FeeCharges, Payments")]
  D4[("D4 Programmes, Modules, ModuleTutors")]

  ADM -- "Registry accounts" --> P1
  ANY -- "email, password" --> P1
  P1 -- "session cookie" --> ANY
  REG -- "new academic, reset, deactivate" --> P1
  P1 <--> D1

  REG -- "student details, status + reason" --> P2
  P2 -- "student, status history" --> D2
  P2 -- "student login" --> D1
  P2 -- "temporary password" --> REG
  P2 -- "tuition charge" --> D3

  REG -- "charges, payments, voids" --> P3
  P3 <--> D3
  P3 -- "balance, overdue" --> REG
  P3 -- "own balance" --> STU

  REG -- "new module, tutor assignments" --> P4
  P4 <--> D4
```

### Level 1b: inside the system, teaching and results

The academic and the student appear twice: on the left as senders, on the right as receivers. It's the same people; drawing them once would loop every reply back across the page.

```mermaid
flowchart LR
  ACA[Academic staff]
  STU[Student]
  REG[Registry staff]

  P5("5. Assessments and coursework")
  P6("6. Marks and results")
  P7("7. Notifications")

  D3[("D3 FeeCharges, Payments")]
  D4[("D4 Programmes, Modules, ModuleTutors")]
  D5[("D5 Assessments, Attachments, Extensions, Comments")]
  D6[("D6 Submissions + upload folder")]
  D7[("D7 Marks, MarkEvents")]
  D8[("D8 Notifications")]

  ACA2[Academic staff]
  STU2[Student]

  ACA -- "brief, files, deadline,<br/>extensions, answers" --> P5
  STU -- "file, questions" --> P5
  D4 -- "an academic's modules" --> P5
  P5 <--> D5
  P5 -- "submission" --> D6
  P5 -- "brief, own deadline" --> STU2
  P5 -- "student work, questions" --> ACA2

  ACA -- "marks, publish" --> P6
  REG -- "sign-off, withhold,<br/>show anyway" --> P6
  P6 <--> D7
  D3 -- "overdue?" --> P6
  D4 -- "credits" --> P6
  D5 -- "weights" --> P6
  P6 -- "visible results,<br/>module and degree result" --> STU2

  P5 -- "published, deadline moved,<br/>extension, question, reply" --> P7
  P6 -- "signed off, mark published" --> P7
  P7 <--> D8
  D6 -- "handed in? (reminders)" --> P7
  P7 -- "bell, notifications" --> ACA2
  P7 -- "bell, notifications" --> STU2
```

Where each process lives in the code. Every process follows the same path: `src/app/api/...` route → `service.ts` (writes) or `queries.ts` (reads) → `rules.ts` (pure logic) → the database.

| Process | Code | Main functions |
| ------- | ---- | -------------- |
| 1. Sign in and accounts | `features/auth`, `features/accounts`, `src/proxy.ts`, `scripts/registry-account.ts` | `authenticate`, `createSession`, `createStaffAccount`, `resetStudentPassword`, `changeOwnPassword` |
| 2. Enrol and keep student records | `features/students` | `enrolStudent`, `allocateStudentNumber`, `changeStatus`, `updateStudentDetails` |
| 3. Fees | `features/fees` | `recordPayment`, `voidPayment`, `addCharge`; `summariseAccount` (balance and overdue) |
| 4. Modules and tutors | `features/modules`, `features/accounts`, `features/assessments/access.ts` | `createModule`, `setTutorModules`; `tutorScope` (an academic's modules) |
| 5. Assessments and coursework | `features/assessments` | `createAssessment`, `updateBrief`, `publishAssessment`, `moveDeadline`, `grantExtension`, `submitWork`, `postComment` |
| 6. Marks and results | `features/results` | `saveMarks`, `signOffMarks`, `publishMarks`, `releaseResults`, `setFeeHoldWaiver`, `getMyResults`; `classify`, `moduleResult`, `degreeResult` |
| 7. Notifications | `features/notifications` | `notify` (called inside the other processes' transactions), `listNotifications`, `listReminders`, `countForBell` |

### Level 2: handing in work (process 5)

```mermaid
flowchart LR
  STU[Student]
  STU2[Student]
  P51("5.1 Check the file<br/>checkSubmissionFile")
  P52("5.2 Decide: allowed? late?<br/>studentDeadline, decideSubmission")
  P53("5.3 Save the file")
  P54("5.4 Record the submission")
  D2[("D2 Students")]
  D5[("D5 Assessments, Extensions")]
  D6a[("Upload folder")]
  D6[("D6 Submissions")]

  STU -- "PDF or Word file" --> P51
  P51 -- "refused: wrong type, too big" --> STU2
  P51 -- "file, type checked by content" --> P52
  D2 -- "status, programme" --> P52
  D5 -- "deadline, extension, open?" --> P52
  D6 -- "earlier version?" --> P52
  P52 -- "refused: not enrolled, closed,<br/>on-time work can't be replaced late" --> STU2
  P52 -- "isLate fixed now" --> P53
  P53 -- "file under a random key" --> D6a
  P53 --> P54
  P54 -- "new row, or replace and count the attempt" --> D6
  P54 -- "two uploads at once: 409, new file deleted" --> STU2
  P54 -- "handed in, on time or late" --> STU2
```

### Level 2: releasing results (process 6)

```mermaid
flowchart LR
  ACA[Academic staff]
  REG[Registry staff]
  STU[Student]
  P61("6.1 Enter marks<br/>saveMarks")
  P62("6.2 Exam-board sign-off<br/>signOffMarks")
  P63("6.3 Publish<br/>publishMarks")
  P64("6.4 Withhold or show anyway<br/>releaseResults, setFeeHoldWaiver")
  P65("6.5 Show results<br/>getMyResults")
  D7[("D7 Marks<br/>+ a MarkEvent for every change")]
  D2[("D2 Students")]
  D3[("D3 Fees")]
  P7("7. Notifications")

  ACA -- "scores 0-100" --> P61
  P61 -- "DRAFT marks; a changed score clears sign-off" --> D7
  REG -- "board date" --> P62
  P62 -- "signedOffAt" --> D7
  P62 -- "ready to publish" --> P7
  ACA -- "publish" --> P63
  D7 -- "signed-off drafts" --> P63
  P63 -- "PUBLISHED" --> D7
  P63 -- "mark published (if visible)" --> P7
  REG -- "reason, or show anyway" --> P64
  P64 -- "WITHHELD / lifted" --> D7
  P64 -- "fee hold waived (who, when)" --> D2
  D7 -- "published marks" --> P65
  D3 -- "overdue?" --> P65
  D2 -- "waived?" --> P65
  P65 -- "marks, bands, module and degree result,<br/>or 'contact the Registry'" --> STU
```

### Inside one request: the layers every change goes through

```mermaid
flowchart LR
  B[Browser form]
  PX("proxy.ts<br/>no cookie: go to /login")
  R("route.ts + apiHandler<br/>signed in? right role?")
  Z("Zod schema<br/>valid input?")
  S("service.ts<br/>in your scope? still as you saw it?")
  RU("rules.ts<br/>pure business rules")
  TX("one transaction<br/>the change + history + notifications")
  DB[("PostgreSQL<br/>CHECKs, unique keys, trigger")]

  B -- "fetch /api/..." --> R
  B -. "page loads" .-> PX
  R -- "401 / 403" --> B
  R --> Z
  Z -- "422 with field errors" --> B
  Z --> S
  S <--> RU
  S -- "404 outside scope, 409 changed, 422 rule broken" --> B
  S --> TX
  TX --> DB
  DB -- "refused (409 duplicate, 422 CHECK):<br/>roll back everything" --> B
  TX -- "200 / 201" --> B
```

Every error goes back in one shape, `{ error: { code, message, fields? } }`. Because the history rows and notifications are written in the same transaction as the change, a refused or failed change leaves neither behind.

## How I used AI

I planned and directed this project; Claude Code (an AI coding assistant) carried out the work within the plan and rules I set.

- **The plan was mine.** Before any code, I worked through the brief and decided the scope, the data model's key choices, the business rules, the UK university conventions to follow, and the order of the phases. Claude turned those decisions into written plan documents, which I reviewed and corrected. I kept the plan up to date as decisions changed.
- **I set how Claude worked:**
  - one branch and one pull request per phase, which I reviewed before merging, and nothing committed to `main`;
  - a design direction I chose ("the Registry's filing room"), with a rule against generic, template-looking UI;
  - every feature checked against the real database, not assumed to work.
- **Decisions I made along the way**, for example:
  - real sign-in with a small auth of my own instead of Auth.js, because Auth.js password sessions can't be revoked (a withdrawn student would stay signed in);
  - two staff roles, Registry and Academic, because the person who enrols students shouldn't also set and mark coursework;
  - the academic publishes results, not the Registry, and overdue fees hide them automatically;
  - one account rule instead of a Super Admin: nobody manages accounts at their own level;
  - pages organised by module, history lists that can't grow without limit, instant notifications, and readable colours.
- **How I checked the work:** unit tests for the rules, end-to-end scripts for every feature (each role, two people acting at once, the database's own rules), screenshots on desktop, phone and dark mode, and my own review. That review caught real problems: a database default that would have left a student's login behind after its record was deleted, a loading screen that turned "not found" pages into normal ones, and layout issues such as a stray scrollbar and a table that grew sideways with every assessment.

## What I'd do next

- **Email the sign-in instead of showing it.** Today Registry sees a temporary password once (after enrolling, creating an academic, or a reset) and hands it over. With an email service, an "Email sign-in link" button would send the student a one-time link (valid for a day, single use) to set their own password. The link is sent instead of the password itself, so no working password ever sits in an inbox. The same button would replace a forgotten password.
- **Refund a credit.** An overpaid account shows as "in credit", but paying the money back isn't recorded yet. A refund entry (amount, date, reference) would reduce the credit, with the same void rule as payments.
- **Instalment plans.** Tuition is one charge with one due date. Splitting it into instalments (e.g. Oct / Jan / Apr, or Student Loan Company portions) would make "overdue" apply to each instalment.
- **Upload straight to storage.** Files go through the app's server, so they're capped at 4 MB (Vercel refuses request bodies over 4.5 MB). Uploading from the browser directly to file storage would lift the cap.
- **Moderation.** Every mark change is now recorded, but there's no second check. The next step is moderation: another tutor of the module reviews a sample of marks before the exam board can sign them off.
- **Year weighting, resits and compensation.** Module and degree results use weights and credits, but every year counts the same, and a failed module stays failed. Next: a year/level on each module with year weights (e.g. Year 2 40%, Year 3 60%), resit marks (usually capped at 40), and condoning a narrow fail.
- **Edit modules and add programmes.** The Registry can add a module, but not yet rename one, change its credits or add a programme. Changing credits changes degree results at once, so it would need a recorded reason.
- **Email notifications and scheduled publishing.** Notifications are in-app only. With an email service, each one could also be emailed (or sent as a daily digest), with a per-user setting. A draft could also be given a time to publish itself.
- **Search on the archives.** Closed assessments and accounts are paged, but finding an old one means paging through. A search box (title or module code, or a name) would go straight to it.
- **Assessments per session.** An assessment belongs to a module, not to a session, so "who should submit" means students on the programme who enrolled before the deadline.
