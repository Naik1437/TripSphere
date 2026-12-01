# TripSphere release runbook

Use the already authenticated GitHub and Vercel CLIs from the TripSphere repository root. Install Node 24+, Git, GitHub CLI and tar. Link only the existing TripSphere Vercel project. The release utility pins Vercel CLI 68.0.0 and reads no local payment, database or session secrets. Configure production credentials as Vercel Secrets through the existing project.

## Review and stage

1. Select the full SHA at the head of PR #1 and the successful Runtime verification run for that SHA. Both required jobs, `runtime` and `containers`, must pass.
2. Run `node scripts/release.mjs 1 FULL_TESTED_SHA CI_RUN_ID v1.0.0` to check the gate. It reports the open-PR status and returns promptly. GitHub auto-merge waits for an independent reviewer and the protected checks.
3. After the approved merge, confirm the production Vercel Secrets cover Neon, JWT, service authentication and Stripe test keys and the production-specific webhook signing secret. For the educational deployment set `GEOCODING_ENABLED=true` and `EMAIL_MODE=capture` in Production. Keep exact production `WEB_ORIGIN`, secure cookies and simulation disabled. Preview settings and its alias remain separate.
4. Run the same command with `--execute`. The script verifies independent approval of the tested head, protected main and identical tested and merged trees. It archives that exact commit, stages a production-target build without assigning domains, checks staged readiness and rechecks the release gate.
5. The script promotes the healthy staged deployment, checks production and Preview HTTP readiness and creates the annotated release tag on the approved merge. Checkout, provider verification and natural cloud expiry remain separate production smoke tests using synthetic data and the existing test sandbox. A Vercel build using production environment variables is required for the approved release.

## Rollback

The script automatically attempts rollback if health or Preview preservation checks fail after promotion and the new deployment still owns production. It checks the restored production alias and readiness before reporting rollback. If a command fails, inspect the alias before retrying. For a later rollback use `npx --yes vercel@68.0.0 rollback PREVIOUS_DEPLOYMENT_ID`, then verify the production home and `/health/ready` and confirm the Preview alias still points to its original deployment. Rollback reassigns application traffic. Cloud schema or data recovery is a separate decision that uses an isolated restore first.

The approval preflight can be run without deployment or tag writes. Production promotion, rollback execution and final tagging require actual review and have no pass claim until run.
