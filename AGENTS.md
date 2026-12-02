# Agents

Shared instructions for AI coding agents working in this repository. These instructions apply to all coding agents, regardless of the model or tool being used. Follow applicable project-specific instructions and use relevant skills when available.

## Project Summary

- **Project:** MakulScrum (Scrum + Gamification; formerly Scrumification — the folder, package, and database names still use `scrumification`)
- **Description:** Web app that gamifies Scrum for a student camp. Players are grouped into teams ("มกุล" 0–9) that earn points from activity check-ins and achievements, spend them in a shop, and compete on a leaderboard. ScrumMaster/Administrator manage the game. The project is being **rewritten from a legacy CodeIgniter 3 app to Next.js fullstack**; the legacy code in `legacy/` is the behavioral reference. v1 goal is feature parity with the legacy app (fixing its known bugs), built as a public portfolio project; better UX/UI comes after parity.
- **Core Features:** Login and role-based access (teams, team mentors, ProductOwner, ScrumMaster, Administrator); activity check-in within date/time windows; team points from achievements; shop with item types (Common / Daily / Special) and an item-use approval flow; team and individual leaderboard; Kanban board and work assignment; admin management for users (incl. CSV import), groups, roles, activities, achievements, shop, work; activity and achievement reports.
- **Requirements:** `docs/legacy-context.md` (legacy architecture, roles, game logic, known bugs) and `legacy/database/schema.sql` (legacy schema, no data)
- **Plan:** `docs/handoff.md` (decisions so far and next steps); design doc `docs/superpowers/specs/2026-11-28-nextjs-rewrite-design.md` (approved); slice 1 implementation plan `docs/superpowers/plans/2026-11-28-slice-1-scaffold-auth.md` (slice 1 implemented); slice 2 implementation plan `docs/superpowers/plans/2026-11-28-slice-2-activities-checkin.md` (slice 2 implemented); slice 3 implementation plan `docs/superpowers/plans/2026-11-28-slice-3-points-achievements.md` (slice 3 implemented); slice 4 implementation plan `docs/superpowers/plans/2026-11-29-slice-4-shop-item-requests.md` (slice 4 implemented); slice 5 implementation plan `docs/superpowers/plans/2026-11-30-slice-5-leaderboard-individual-awards.md` (slice 5 implemented); slice 6 implementation plan `docs/superpowers/plans/2026-11-30-slice-6-admin-reports-csv.md` (slice 6 implemented); slice 7 implementation plan `docs/superpowers/plans/2026-11-30-slice-7-kanban-works.md` (slice 7 implemented); plans for later slices not yet written
- **Constraints:** The repo is public. Never commit real personal data (names, student IDs, passwords or hashes, photos); use fictional demo data only.

## Tech Stack

Next.js app is scaffolded at the repo root (slice 1: scaffold, database, auth, admin users page). Stack:

- **Language:** TypeScript
- **Framework:** Next.js fullstack (App Router, Route Handlers / Server Actions) on Node.js
- **UI &amp; Styling:** Tailwind CSS + shadcn/ui
- **Database &amp; Storage:** PostgreSQL + Drizzle ORM (drizzle-kit for migrations); migrating legacy MySQL/MariaDB data is out of scope for v1 (demo uses fictional seed data only)
- **Authentication:** Auth.js (Credentials provider)
- **Testing:** Vitest (unit / game logic) + integration tests against real PostgreSQL (Docker locally, service container in CI) + Playwright (E2E), run in GitHub Actions
- **CSV import:** csv-parse (server-side only, `csv-parse/sync`)
- **Package Manager:** pnpm
- **Deployment:** Vercel (app) + Supabase (PostgreSQL only; no Supabase Auth). See `docs/handoff.md` for connection and security requirements

Legacy stack (current code in repo, reference only): PHP 7.4, CodeIgniter 3.1.4, MariaDB 10.4 (`mysqli`), AdminLTE 2.4.18 (Bootstrap 3 + jQuery), Robot Framework + SeleniumLibrary.

## UI/UX Theme — Modern Gaming

- Modern Gaming and Esports-inspired design with a clean, professional dashboard experience.
- Use System theme Mode as the default, with Light, Dark Mode support.
- Use Deep Navy backgrounds, Indigo primary colors, Cyan highlights, and Gold for rewards.
- Apply subtle gradients, glowing accents, rounded cards, and smooth micro-interactions.
- Each team has its own identity, using its existing animal logo and unique color.
- Use `src/assets/images/MakulScrum-{0-9}.png` as the color reference for each team:
  - Team 0: cyan
  - Team 1: orange
  - Team 2: pink
  - Team 3: green
  - Team 4: purple
  - Team 5: blue
  - Team 6: red
  - Team 7: gold
  - Team 8: violet
  - Team 9: turquoise
- Staff accounts (ScrumMaster, Administrator) use a blue primary with red as the second brand color across the app, plus a "ทีมงาน" badge (`data-theme-staff` in `app-shell.tsx`, tokens in `globals.css`).
- Present points as in-game currency, achievements as collectible badges, and the leaderboard as competitive rankings.
- Use gaming-inspired elements without compromising usability, readability, or accessibility.
- Keep the interface responsive, consistent, and uncluttered.
- Avoid excessive neon effects, heavy animations, and unnecessary visual complexity.
- Preserve existing business logic and prioritize feature parity before major UX enhancements.

### Dependency Rules

- Verify existing dependencies against project manifests before use.
- Prefer native APIs or existing dependencies when equally effective.
- Prefer established, well-maintained libraries over complex custom implementations.
- Evaluate dependencies based on security, maintainability, performance, compatibility, and cost.
- Explain the benefits and trade-offs and obtain approval before adding new dependencies.

## Commands

Next.js app (pnpm scripts):

```bash
# Install dependencies
pnpm install

# Run locally
pnpm dev

# Build / start production build
pnpm build
pnpm start

# Lint and type check
pnpm lint
pnpm typecheck

# Start local PostgreSQL (Docker, port 54329)
pnpm db:up

# Generate migration from Drizzle schema
pnpm db:generate

# Apply migrations to PostgreSQL (uses DIRECT_URL)
pnpm db:migrate

# Seed/reset fictional demo data (refuses to run without DEMO_RESET=true)
DEMO_RESET=true pnpm demo:reset

# Unit tests (Vitest)
pnpm test

# Integration tests against real PostgreSQL (needs TEST_DATABASE_URL)
pnpm test:int

# E2E tests (Playwright; needs E2E_DATABASE_URL and AUTH_SECRET, builds and serves on port 3100)
pnpm test:e2e
```

Deployment commands: TBD.

Legacy app (reference only):

```bash
# Create legacy schema (no data)
mysql -uroot -e "CREATE DATABASE gemi_ossddb CHARACTER SET utf8mb4"
mysql -uroot gemi_ossddb < legacy/database/schema.sql

# Run legacy E2E tests (needs ChromeDriver, a running legacy app and a test account)
robot --variable USERNAME:<user> --variable PASSWORD:<pass> "legacy/Test/<module>/<file>.robot"
```

### Command Rules

- Use the project's existing scripts and tooling.
- Run relevant validation commands after code changes.
- Follow project-specific testing restrictions.
- Do not deploy, publish, or run destructive commands without explicit approval.
- Report failed or skipped validation commands with reasons.
- Keep this section updated when available commands change.

## Project Structure

Existing structure:

```text
scrumification/
  legacy/                 # Legacy CodeIgniter 3 app — reference only, do not modify
    application/          # controllers/, models/, libraries/Auth.php, helpers/, views/, config/
    assets/               # AdminLTE and images (cluster, item); user photos removed
    database/schema.sql   # Legacy schema without data
    Test/                 # Robot Framework E2E tests per module (credentials replaced by variables)
    system/               # CodeIgniter core
    README.md             # Legacy setup guide
  src/                    # Next.js app (App Router)
    app/
      (auth)/login/       # Login page, form and server action
      (app)/              # Authenticated area: layout with app shell, home page
        admin/            # Admin layout and page
          users/          # User management page, server actions and form components
          activities/     # Activity management page, server actions and form components
          achievements/   # Achievement management page, server actions and form components
          special-awards/ # Special award (give / revoke) page and server actions
          shop/           # Shop item management page, server actions and form components
          item-requests/  # Item-use request approval page and server actions
          individual-awards/ # Individual award management and granting page
          teams/          # Team name / color / image editing page
          works/          # Work (project topic) management page
        check-in/         # Check-in page, server action and check-in button
        shop/             # Shop page: buy items, team inventory, request item use
        leaderboard/      # Team ranking and individual awards; admin visibility toggle
        reports/          # Check-in and achievement reports (admin + product owner)
        kanban/           # Static sample Kanban board (no persistence, as in legacy)
        teams/            # Teams list page
        teams/[id]/       # Team page
      api/auth/[...nextauth]/  # Auth.js route handler
    assets/images/        # Brand logo and team badge artwork (design source; badges are copied to public/images/teams/makul-{n}.png)
    components/           # app-shell.tsx, team-switcher.tsx, confirm-button.tsx, theme-provider/theme-toggle (next-themes), team-badge.tsx, points.tsx (points as currency); nav/ holds the menus (main, admin, phone sheet); ui/ holds shadcn/ui components
    db/                   # Drizzle client, schema, reset helper; seed/ holds fictional demo data
    features/             # Business logic per feature: achievements, activities (schema, service, checkin, queries), auth, individual-awards, leaderboard, points (ledger, queries), reports, settings, shop (items, purchases, item-use requests), special-awards, teams (queries, service), users (service, queries, schema, CSV import, tests), works
    lib/                  # Shared helpers: permissions, session, password, username, errors, action-result, run-action, pg-error, time (Asia/Bangkok), points (formatPoints), shop-labels, team-picker, role-labels, utils
    types/                # Type augmentations (next-auth)
    auth.ts               # Auth.js setup (Credentials provider)
    auth.config.ts        # Edge-safe Auth.js config
    proxy.ts              # Route protection (Next.js proxy)
  drizzle/                # Generated SQL migrations
  docker/postgres/        # Init SQL for the local PostgreSQL container
  e2e/                    # Playwright specs, global setup and helpers
  tests/                  # Vitest integration setup
  scripts/                # demo-reset.ts
  .github/workflows/      # ci.yml (lint, typecheck, unit, integration, e2e)
  docs/
    legacy-context.md     # Legacy architecture, roles, game logic, known bugs
    handoff.md            # Decisions so far, open questions, next steps
    superpowers/          # Design doc (specs/) and implementation plans (plans/)
  docker-compose.yml      # Local PostgreSQL 17
  drizzle.config.ts       # drizzle-kit config
  playwright.config.ts    # Playwright config
  vitest.config.ts        # Vitest config (unit and integration projects)
  README.md               # Setup, demo accounts, test commands (Thai)
  AGENTS.md
  LICENSE                 # MIT
```

Integration tests are named `*.int.test.ts` and sit next to the code they test; unit tests are `*.test.ts`.

### Structure Rules

- Follow the existing project architecture and naming conventions.
- Place new files in the appropriate directories.
- Keep related functionality together.
- Maintain clear separation of responsibilities.
- Reuse existing modules before creating new ones.
- Create directories only when needed.
- Avoid unnecessary restructuring or abstraction.
- Keep this section updated when significant structural changes occur.

## Architecture Rules

- Follow the existing architecture and established project patterns.
- Maintain clear separation of concerns and module boundaries.
- Keep business logic independent of presentation and infrastructure where appropriate.
- Prefer simple, maintainable solutions over unnecessary abstractions.
- Reuse existing components, modules, and utilities before creating new ones.
- Avoid circular dependencies and unnecessary coupling.
- Keep changes focused on the requested scope.
- Preserve backward compatibility unless explicitly required otherwise.
- Do not introduce new architectural patterns or perform major refactoring without approval.
- Document significant architectural decisions and their trade-offs.

## Working Conventions

- Inspect relevant code and documentation before making recommendations.
- Think independently and identify risks, assumptions, and trade-offs.
- Present the proposed scope and obtain explicit approval before making changes.
- Do not expand the scope without approval.
- Ask for clarification when requirements or consequences are unclear.
- Preserve existing functionality unless explicitly requested otherwise.
- Do not overwrite or revert unrelated user changes.
- Prefer evidence and verification over assumptions.
- Acknowledge mistakes concisely and focus on resolving them.
- Once a scope is approved, proceed within that scope without requesting repeated approval.
- Subagents may execute delegated tasks within the parent agent's approved scope.

## Testing &amp; Verification

- Follow the project's testing policy.
- Run relevant validation commands after implementation.
- Verify affected behavior and potential regressions.
- Do not weaken or remove tests to make changes pass.
- Never claim successful verification without evidence.
- Report failed, skipped, or unavailable verification.

### Project Testing Policy

- Agents may write and run tests without asking first.
- Never delete tests, skip them, or weaken assertions to make a change pass.
- Never run tests, seeds, or migrations against a production database; use a local or CI PostgreSQL only.
- The public demo database (Supabase) is not production, but it may be seeded or reset only through the `demo:reset` script with `DEMO_RESET=true` (run manually via the "Demo reset" GitHub Action or locally by the owner); never point tests at it.
- Test game logic (points, stock, check-in windows, item approval) with integration tests against real PostgreSQL, not mocks.
- Each vertical slice is done only when its tests pass; do not start the next slice before that.

## Git Rules

- Preserve existing staged and unstaged user changes.
- Never run `git commit` unless explicitly requested.
- Never run `git push` or create remote releases.
- Do not rewrite Git history without explicit approval.
- Ask before proceeding whenever scope is ambiguous, an action is destructive or irreversible, adds dependencies, changes external services, affects data outside the workspace, or cannot be completed as requested.
- After completing code changes:
  - Summarize what changed.
  - List important files changed.
  - Mention any remaining concerns or follow-up work.
  - Suggest a concise Git commit message based on the actual changes.
  - Use Conventional Commits format when appropriate.
- Never add AI/agent attribution to commits, tags, pull requests, or release notes (for example `Co-Authored-By: Claude …` or "Generated with …"). GitHub counts co-author trailers as repository contributors, and a pushed trailer cannot be removed without rewriting history..

### Git Commit Message

```
You are a senior software engineer reviewing git changes.

Your task:
Generate a high-quality commit message based ONLY on the relevant git changes.

Rules:

1. If staged changes exist (git diff --cached), use ONLY staged changes.
2. If no staged changes exist, use the regular git diff.
3. Never mix staged and unstaged changes.
4. Use Conventional Commit format.
5. Include scope if identifiable (e.g., auth, books, notes, editor, sync, search, ui, deploy, docs).
6. If Jira keys appear in the diff, include them after the scope.
7. Keep subject line concise (<= 100 chars).
8. Focus on business impact, not syntax noise.
9. Ignore whitespace-only or formatting-only changes.

Output format: feat(feature_name): short summary

Example:
fix(sync): keep local draft until Firestore write succeeds so typed text is never lost
```
