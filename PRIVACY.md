# Privacy Policy — Estuarine QA/QC Field Review Queue

**Last updated:** December 2026

## Data Collected & Stored
Estuarine QA/QC Field Review Queue runs natively on Atlassian Forge (`Runs on Atlassian`) with zero external network egress. All application data remains strictly inside your Atlassian cloud site's isolated Forge Key-Value Store (KVS):
- **Reviewer Attribution:** Atlassian `accountId` and display name recorded alongside QA/QC disposition events (`A`, `J`, `R`, `H`) and lab drift post-checks to maintain a scientific audit trail.
- **Jira & Confluence Context:** Issue keys, issue summaries, and Confluence SOP titles/version numbers accessed via `asUser()` scoped permissions.

## Data Sharing & Retention
- No data is transmitted to third-party servers, external analytics, or external AI providers.
- Uninstalling the app from your Atlassian site removes access to all app-stored KVS records.
