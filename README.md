# Field Review Queue — Estuarine QA/QC & Scientific Data Provenance

> **Codegeist 2026 Submission (Specialized Industries — Runs on Atlassian)**

### One-Click Judge Installation (Jira + Confluence)
**[Install Field Review Queue on Your Atlassian Test Site](https://developer.atlassian.com/console/install/5c9350fe-49e4-4adf-8255-783094662b13?signature=AYABeHBXP89lI39k1g071OdeptwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB%2BJ71sixHiBRwIg59Rjj6ZgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLzYasPHK9GsfU7oYQIBEIA71UR0VqbzrVLWJbyNFdjRPxt3tH4b5WgwEFY5vo7olbQpuy2xZNp3qhpA%2Fafl3zZn5iIrDrR9Ecubao0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHZYMZW2ZYPW7d4uPMsyoXtAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMHUWRs160uB7zerBpAgEQgDusJz3%2F2N7QDw27F5JO1LbOhPQDuLEQ2R3vnafPwM4CtL8ZSJ9B6Bhy4GyzGEGN6RrJgu2ZGz7Dps%2BxJwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAaBngUPBXXboyY53Gel3XWwAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy45IrG5pUdGNWuodICARCAO3pYLsP08CmSOsvYs%2BFxMPdIZUdyDM3Bq6Za%2FbbHqYut106B80aYPOUgH1dBXG31CeFC2gGALUzXQtwfAgAAAAAMAAAQAAAAAAAAAAAAAAAAACdD4P8JLOeZH2GeyIDIHVD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLWJSJSDjDkLT%2F0wkHH929088A4%2BdTNJdiOioJ6lxTF34PffQhpoIXvox6rp4ypm3zMlMYiHFEn%2F%2ByksOHfckKhSbk%3D&product=confluence&product=jira)**

---

## Quick Judge Walkthrough (3 Minutes)
1. **Optional Confluence SOP:** Create a Confluence page titled `Estuarine QA/QC SOP — Hypoxia, Salinity & Units Verification` with keywords `hypoxia`, `salinity`, and `units` (or skip—the app degrades gracefully).
2. **Jira Issue Review:** Create a Jira issue titled `Conimicut Point Hypoxia Anomaly (2.1 mg/L DO)`, open **Field Review Queue** under the Apps/Forge icon, log a lab drift check (`0.06`), and commit a disposition (`A`, `J`, `R`, or `H`) to see the append-only audit log, synced `[Estuarine QA/QC]` comment, and `qa-*` label.
3. **Visual Queue & Export:** Open **Estuarine QA/QC Queue** in the project sidebar to inspect Q4 baseline range bars and click **Download CSV** or **Download JSON**.
4. **Rovo Agent:** Open **Ask Rovo → Estuary QA Analyst** and ask: `Which Narragansett Bay readings are blocking the Q4 dataset release?`
