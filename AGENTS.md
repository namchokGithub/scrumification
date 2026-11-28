# Agents

Shared instructions for AI coding agents working in this repository. These instructions apply to all coding agents, regardless of the model or tool being used. Follow applicable project-specific instructions and use relevant skills when available.

## Project Summary

- **Project:** Scrumification (Scrum + Gamification)
- **Description:** Web app that gamifies Scrum for a student camp. Players are grouped into teams ("มกุล" 0–9) that earn points from activity check-ins and achievements, spend them in a shop, and compete on a leaderboard. ScrumMaster/Administrator manage the game. The project is being **rewritten from a legacy CodeIgniter 3 app to Next.js fullstack**; the legacy code in `legacy/` is the behavioral reference. v1 goal is feature parity with the legacy app (fixing its known bugs), built as a public portfolio project; better UX/UI comes after parity.
- **Core Features:** Login and role-based access (teams, team mentors, ProductOwner, ScrumMaster, Administrator); activity check-in within date/time windows; team points from achievements; shop with item types (Common / Daily / Special) and an item-use approval flow; team and individual leaderboard; Kanban board and work assignment; admin management for users (incl. CSV import), groups, roles, activities, achievements, shop, work; activity and achievement reports.
- **Requirements:** `docs/legacy-context.md` (legacy architecture, roles, game logic, known bugs) and `legacy/database/schema.sql` (legacy schema, no data)
- **Plan:** `docs/handoff.md` (decisions so far and next steps); design doc and implementation plan not yet written
- **Constraints:** The repo is public. Never commit real personal data (names, student IDs, passwords or hashes, photos); use fictional demo data only.

## Tech Stack

Target stack (Next.js app is planned and not yet scaffolded):

- **Language:** TypeScript
- **Framework:** Next.js fullstack (App Router, Route Handlers / Server Actions) on Node.js
- **UI &amp; Styling:** Tailwind CSS + shadcn/ui
- **Database &amp; Storage:** PostgreSQL + Drizzle ORM (drizzle-kit for migrations); legacy data is MySQL/MariaDB and needs a one-off migration
- **Authentication:** Auth.js (Credentials provider)
- **Testing:** Vitest (unit / game logic) + integration tests against real PostgreSQL (Docker locally, service container in CI) + Playwright (E2E), run in GitHub Actions
- **Package Manager:** pnpm
- **Deployment:** Vercel (app) + Supabase (PostgreSQL only; no Supabase Auth). See `docs/handoff.md` for connection and security requirements

Legacy stack (current code in repo, reference only): PHP 7.4, CodeIgniter 3.1.4, MariaDB 10.4 (`mysqli`), AdminLTE 2.4.18 (Bootstrap 3 + jQuery), Robot Framework + SeleniumLibrary.

### Dependency Rules

- Verify existing dependencies against project manifests before use.
- Prefer native APIs or existing dependencies when equally effective.
- Prefer established, well-maintained libraries over complex custom implementations.
- Evaluate dependencies based on security, maintainability, performance, compatibility, and cost.
- Explain the benefits and trade-offs and obtain approval before adding new dependencies.

## Commands

Next.js app: not yet scaffolded, so no scripts exist yet. Expected once created with the standard Next.js scripts:

```bash
# Install dependencies
pnpm install

# Run locally
pnpm dev

# Build
pnpm build

# Lint
pnpm lint

# Generate migration from Drizzle schema
pnpm drizzle-kit generate

# Apply migrations to PostgreSQL
pnpm drizzle-kit migrate
```

Tests and deployment commands: TBD.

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
  docs/
    legacy-context.md     # Legacy architecture, roles, game logic, known bugs
    handoff.md            # Decisions so far, open questions, next steps
  AGENTS.md
  LICENSE                 # MIT
```

Planned structure (Next.js app at the repo root): layout TBD; to be documented here once scaffolded.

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
