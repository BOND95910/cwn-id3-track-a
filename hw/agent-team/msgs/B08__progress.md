# B08 progress — done
- pages: /login /submit /results /report /telemetry + / (role redirect) + not-found · root layout carries NavBar + build-stamp on every page
- components/: BuildStamp, NavBar, LogoutButton, LoginForm, SubmitForm, ResultsTable (override dialog), ReportDateInput, TelemetryLive, home-path.ts, server/session.ts · web/middleware.ts (pages only; /api excluded)
- verified: next build OK · throwaway pg + next start :3439 · curl + Playwright: RBAC redirects, 322 rows on /results, override G8 error/success, report-date nav, CSV download, urgent 6 → submit-error / 5 → 201, build-stamp
