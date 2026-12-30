# Website contact delivery

## Sage card callbacks

The production build takes the public `VITE_SAGE_DISCOVERY_CONTACT_URL` from
GitHub Actions repository variables. Before enabling it, verify it points at
the approved Sweetwater inquiry webhook that accepts `legacy-card` and
returns the saved request ID. This setting is shared with Sage Discovery,
so also verify the AI help and app idea forms. Never include an access token
in this URL. Leave it unset to keep the email fallback. The staging workflow
does not pass this production setting.

On `/card/`, **Request a call** collects a callback number and submits a separate
`card-callback` inquiry through `VITE_SAGE_DISCOVERY_CONTACT_URL`. Retries with
unchanged details reuse the same request ID while the page is open. The page
confirms receipt only when the endpoint accepts that ID. A missing endpoint or
failed request leaves **Email Clint** available. Requesting a callback does
not opt the visitor into marketing or schedule an appointment.

Run `node scripts/card-callback-browser.mjs` with Playwright installed or set
`PLAYWRIGHT_MODULE` to its `index.mjs`. The test intercepts all external requests.

## Website forms

The shared home/services form uses Website Contact Capture (`tXl1IzKp4g5Kzp1aLbVps`) and the Trellis inquiry queue. Lead Email Alerts (`rPHbi13hY557tAqgb-NsF`) sends internal alerts only to **boilermanc@gmail.com**, from `Sweetwater Technology <team@sweetwater.technology>`. Email inquiries set Reply-To to the visitor. Phone-only inquiries remain supported. Only [checklist signups](#2027-readiness-checklist) qualify for a separate visitor email. No marketing subscription is created.

## Contract and security

Set `VITE_HOME_CONTACT_ENABLED=true` and the existing public `VITE_BOOKING_TURNSTILE_SITE_KEY` for production. The shared widget uses action `sweetwater-contact`; booking retains `sweetwater-booking`. The default contact webhook is defined in `src/components/ServiceContactForm.tsx`; `VITE_HOME_CONTACT_URL` can override it. Never put a Turnstile secret or service credential in Vite settings.

The backend validates origin, UUID, field types and limits, honeypot, contact method, and intent before verifying Turnstile action and hostname. It saves the canonical `intro_contact_request` / `website-contact` payload with `context.summary` through `capture_sweetwater_inquiry`. Security tokens are excluded from the durable payload so a refreshed token does not invalidate an unchanged retry. The existing database function atomically saves the inquiry and queues its notification, rejects conflicting reuse of a request ID, and limits inquiries per identity.

The form preserves entered text on failure, disables repeated submission while pending, and requires an HTTP success plus `accepted: true` and its exact request ID before displaying receipt. Receipt means durably queued, not email delivery. The notification worker claims queued messages every minute, uses the inquiry request ID as its Resend idempotency key, records provider results, and retries transient failures within the existing retry window. Monitor terminal failures; a saved inquiry must not be silently lost.

Workflow exports are in `n8n/contact/`. Regenerate the contact and notification changes with `node scripts/build-contact-workflow.mjs`. Credential references in exports identify existing n8n credentials. No secret values are stored. Production execution-data retention was set to None for successful, failed, and manual runs in both workflows. Verify these settings in the editor before publication because importing workflow JSON may not apply them.

## Verification and recovery

Run `npm run lint`, `npm run build`, `node --test scripts/*.test.mjs`, and `npm run audit:html`. Use `node scripts/home-contact-preview.mjs` at port 4005 for an isolated first-failure/second-success test. That mock never forwards or saves messages. Use fictional details. It verifies retained fields and matching acknowledgements, not real delivery.

For production verification, submit a clearly labeled test through the real form, then check the matching inquiry notification status and recipient mailbox. A provider acceptance alone does not prove inbox receipt. Do not bypass Turnstile for a production test.

Rollback: disable the contact flag and redeploy to restore the explicit email fallback. Restore the previous n8n published version if backend behavior must be rolled back. Preserve saved inquiries and their notification state; do not clear the queue as part of a frontend rollback. The pre-change workflow exports were downloaded before publication. No database schema or credential change was needed for this release.

## AI Lab interest

The Lab uses the same endpoint and Turnstile action. The workflow converts `ai-lab-interest` requests into the existing inquiry contract with source `website:/ai-lab-january-2027`. Business type and the four allowlisted, 100-character UTM fields travel in `context`; the optional tips opt-in travels in `consent.aiLabUpdates`. General marketing consent stays false. The checkbox records consent for follow-up and does not subscribe anyone to an external list.

The Lab uses its email fallback until the updated n8n workflow is published and persistence is verified with a fictional record, including its source, UTM values, and opt-in. Then set the GitHub Actions repository variable `VITE_AI_LAB_INTEREST_ENABLED=true` for the next authorized deploy. If the intake contract strips any fields, keep the fallback active while correcting storage. To roll back the form, unset the variable and redeploy.

## 2027 readiness checklist

The homepage promotion below the introduction links to the interactive questions and the PDF signup. Both links set `src=homepage`, so a subsequent request from either link records `context.src` as `homepage` in Trellis. The floating AI guide hides while the promotion is in view.

Anyone can complete [the checklist](https://sweetwater.technology/resources/2027-readiness-checklist/) in the browser. The 24 answers and score live only in page state. The resource page and footer never link to the PDF. The emailed URL is a public static file, so someone who knows it can share it. The form is off by default and falls back to a team email link.

The checklist uses the same Cloudflare Turnstile widget as AI Lab. The form needs the checklist flag, the public `VITE_BOOKING_TURNSTILE_SITE_KEY` and an HTTPS contact endpoint. Without any one of these it shows the email link. A failed or expired challenge disables submission until Turnstile supplies a fresh token. The existing n8n credential verifies that token with Cloudflare before saving. The hostname must be `sweetwater.technology` and the action must be `sweetwater-contact`.

The form sends `readiness-checklist` to the shared contact webhook. Capture saves it as `website-contact` with source `website:/resources/2027-readiness-checklist`, first name, normalized email, optional business, `context.src` and the same four UTM fields as AI Lab. Campaign values are trimmed and capped at 100 characters each. The browser requires a matching saved request ID before confirming. Unchanged retries reuse the ID with fresh security tokens.

The Lead Email Alerts worker runs every minute and sends Clint's usual notification. Saved, non-test checklist signups with either value of the boolean `checklistUpdates` choice qualify for the PDF message. Both the plain text and HTML versions offer the printable PDF and a [link to the interactive checklist](https://sweetwater.technology/resources/2027-readiness-checklist/#checklist). The online link opens at the first section without another signup. It does not restore previous answers. No form values enter the PDF message content.

To limit email to two requests per address in a rolling 24 hours, the worker uses the profile for the normalized email. It checks the two oldest matching inquiry IDs since 24 hours before this request, ordered by creation time and ID. This keeps retries in the same order. Excess requests also count toward the limit. They still save the lead and alert Clint but skip visitor mail. Trellis still limits all new inquiries to five per identity per hour.

Lookup failures stop visitor delivery for that attempt. An unconfirmed lookup or send leaves the saved inquiry in the existing retry process (five-minute delay, up to eight attempts within 23 hours). Both sends reuse separate [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys) based on the same request ID. The shared notification result stores Clint's provider ID on success. A sent status alone does not establish visitor inbox delivery. Check Resend and the recipient mailbox, particularly for a suppressed repeat. Review failed rows manually before any resend.

### Optional emails

[Website Contact Capture](https://n8n.sproutify.app/workflow/tXl1IzKp4g5Kzp1aLbVps) accepts two independent, initially unchecked options. It sets `consent.version` to `checklist-v2` only when both fields are booleans on a checklist request. General `marketing` stays false. Earlier tips-only requests have no version and do not enroll anyone. Changing either choice creates a fresh request ID.

| Follow-ups (`checklistUpdates`) | Newsletter (`newsletter`) | Additional opt-in requested |
| --- | --- | --- |
| No | No | None |
| Yes | No | Two checklist emails only |
| No | Yes | Sweetwater Technology newsletter only |
| Yes | Yes | Both |

Trellis records the choices with the original inquiry. Only an explicit newsletter choice can create a Sweetwater newsletter subscription. Existing pauses, opt-outs and suppressions take precedence. An unchecked box creates no new grant. Both follow-up emails include a Sweetwater-scoped unsubscribe link and one-click headers. A Sweetwater unsubscribe suppresses both optional streams.

Trellis migration `20261230155308_sweetwater_checklist_consent.sql` handles enrollment. The original PDF and alert worker stays separate. After the provider accepts an eligible PDF request, Trellis queues the two tips for 48 and 120 hours later. Repeated requests do not restart a series. Day 5 requires a confirmed day 2 send.

The [Sweetwater Checklist Follow-ups workflow](https://n8n.sproutify.app/workflow/D1GCa3K5u5M9kFBKNG0qm) checks Trellis every minute. Only an explicit checklist tips opt-in on a new `checklist-v2` request qualifies. Before each send, Trellis checks the original consent, the current address, the active profile and branch, and any pauses or suppressions. Newsletter signup alone never qualifies. Manual runs stop before queue access.

Trellis accepts claims for 22 hours after each email is due. The n8n guard also rejects any claim that reaches it 23 hours or more after the due time. To pause both emails, unpublish this workflow. Review pending jobs and confirm credentials, retention settings and the unsubscribe endpoint before resuming. Never backfill older requests or replay expired jobs.

To roll back, restore the previous form before reverting capture. Keep PDF delivery running and retain consent and opt-out records. If enrollment must stop, disable the Trellis `sweetwater_checklist_enrollment` trigger with database approval.

### Local verification

- After editing the checklist follow-ups, run `node scripts/build-checklist-followups.mjs` to rebuild [the workflow export](../n8n/contact/checklist-followups.json). It imports inactive to prevent duplicate schedules. Merging this file leaves the published n8n workflow unchanged.
- Run `node --test scripts/checklist-followups.test.mjs scripts/checklist-followup-email.test.mjs` for offline checks of consent, timing, recipient handling and both email templates.
- From the repository root, run `node scripts/build-contact-workflow.mjs` after editing the workflow sources. It rebuilds capture and updates the checklist branch of the existing alert export in place. Keep the original worker nodes in that export.
- Run `npm run build`, `node --test scripts/*.test.mjs` and `npm run audit:html`. The default build shows the email fallback.
- For both flag states, run `node scripts/readiness-checklist-browser.mjs` with Playwright available or set `PLAYWRIGHT_MODULE` to its installed `index.mjs`. This test intercepts external traffic and simulates Turnstile and delivery. It never sends email. Set `READINESS_SCREENSHOTS` to a temporary directory for screen captures.

### Publish and test before enabling the public form

These steps cover the original PDF-only release. Get approval for each live change, including the real test inquiry and emails. The optional email rollout above has its own Trellis prerequisite.

1. Leave the GitHub Actions **repository variable** `VITE_READINESS_CHECKLIST_ENABLED` unset or false. Release the reviewed feature through the normal PR and approved main deployment. Check the live checklist offers the email fallback and that the PDF at `/downloads/2027-readiness-checklist.pdf` opens with all four pages. Do this before sending the first email.
2. Download backups of both current n8n versions and note their published version IDs. Compare them with the previous exports and preserve any newer live edits. Work in the existing workflows. In each draft, replace the previous canvas with the corresponding export using **Import from File** on an empty canvas. Check for a single trigger, the same workflow ID, the existing credential selections and no pinned data. Disable successful, failed and manual execution retention and progress saving. Do not create another active workflow or change credentials.
3. Publish **Sweetwater Lead Email Alerts** (`rPHbi13hY557tAqgb-NsF`) first using `n8n/contact/lead-alerts.json`. Verify the one-minute schedule, Sproutify Trellis on claim, recent requests and finish, and the same Resend credential on both sends. Wait for [publication](https://docs.n8n.io/workflows/publish/) to finish. Confirm the scheduled worker is active.
4. Publish **Sweetwater Website Contact Capture** (`tXl1IzKp4g5Kzp1aLbVps`) using `n8n/contact/website-contact.json`. Check the production webhook matches `src/lib/contactEndpoint.ts`, the existing Sweetwater Booking Turnstile and Sproutify Trellis selections, and the 45-second timeout. Confirm publication. Stop if either workflow needs a different credential or database contract.
5. Use the private browser check below while the repository flag remains off. Submit once with your own inbox, a recognizable first name such as “Checklist test” and the tips box clear. Complete real Turnstile. This creates a real inquiry and sends two emails. Do not use a test-mode inquiry or bypass the hostname check.
6. Verify one matching request in Trellis, the source above, the campaign fields, both consent values false and no answers. After the worker runs, check Clint's normal alert and your separate **Your 2027 Small Business Readiness Checklist** email. Check the PDF and booking links, then confirm **Fill it out online** opens the first checklist section and checking a box updates the score. If anything is missing, leave the form off and investigate notification errors and Resend activity before retrying.
7. In GitHub **Settings → Secrets and variables → Actions → Variables**, set `VITE_READINESS_CHECKLIST_ENABLED` to `true`. Keep the existing public `VITE_BOOKING_TURNSTILE_SITE_KEY`. Run **Actions → Build and Deploy Sweetwater Technology → Run workflow** on `main` with deployment approval. Verify the new build marker and the form, privacy link and unchecked opt-in in a fresh browser without overrides. Changing the variable alone does not rebuild the site.

#### Private browser check

Use a clean checkout of the approved release and a fresh PowerShell session without a contact endpoint override. Get the existing **public** site key from the GitHub Actions Variables tab. The following creates a local copy of the enabled page with its own script and styles on your clipboard. It does not deploy anything. Do not upload this build.

```powershell
$env:VITE_READINESS_CHECKLIST_ENABLED = 'true'
$env:VITE_BOOKING_TURNSTILE_SITE_KEY = Read-Host 'Existing public Turnstile site key'
npm run build
if ($LASTEXITCODE) { throw 'Build failed' }
$page = Get-Content -Raw -Encoding utf8 dist/resources/2027-readiness-checklist/index.html
$script = [regex]::Match($page, '<script type="module" crossorigin src="(/assets/index-[^"]+\.js)"></script>')
$style = [regex]::Match($page, '<link rel="stylesheet" crossorigin href="(/assets/index-[^"]+\.css)">')
if (!$script.Success -or !$style.Success -or !$page.Contains('Email me the checklist')) { throw 'Check build and flag' }
$js = Get-Content -Raw -Encoding utf8 ('dist' + $script.Groups[1].Value)
$css = Get-Content -Raw -Encoding utf8 ('dist' + $style.Groups[1].Value)
$page = $page.Replace($script.Value, '<script type="module">' + $js.Replace('</script','<\/script') + '</script>')
$page = $page.Replace($style.Value, '<style>' + $css + '</style>')
Set-Clipboard -Value $page
```

Open the [live checklist with test attribution](https://sweetwater.technology/resources/2027-readiness-checklist/?src=owner-test&utm_source=manual) in a separate Chrome profile with DevTools open. In **Network**, reload and right-click the checklist document. Choose [Override content](https://developer.chrome.com/docs/devtools/overrides), select an empty local folder and allow access. In the document editor select all, paste the local page and save. Reload with DevTools open. Only this browser should show the form. The production origin and Turnstile verification stay intact. If the form or widget does not load, stop and keep the public fallback.

After submitting, uncheck **Sources → Overrides → Enable Local Overrides**, close the test profile and PowerShell session, and verify a normal reload shows the public fallback before proceeding to step 7.

### Turn off or recover

Unset the flag or set it to `false` and redeploy the approved site. Confirm the team email link returns and the checklist remains usable. This removes the public form but does not revoke a previously loaded client or cancel queued work. To stop new checklist intake at the server, restore the backed-up capture version. Reconcile already saved checklist requests before restoring the previous alert worker, which only sends Clint's notification. Preserve all inquiry and notification rows.

## October 18 content refresh

Home, Services, AI services, and About share the business-owner voice and navigation. Home leads with practical AI and focused proof, followed by everyday outcomes and the greenhouse story. Work has type filters and excludes personal/family projects while retaining existing detail interactions. LaneWise and SpectIQ use screenshots of their public websites, labeled accurately; Sproutify Farm retains its farm photograph rather than exposing private app data. Headwaters includes the beginner guide, whose canonical route remains under Resources. Terms and Privacy are published with the owner-approved 12-month inquiry policy; see [the manual monthly review procedure](inquiry-retention.md).

The live contact test on October 18 confirmed the form acknowledgement and delivery to Clint’s Gmail inbox, with no other recipients. The follow-up consistency pass aligns contact ownership, booking labels, AI capitalization, and public product wording. The supplied postal address is recorded in both legal pages. The owner subsequently approved 12 months after last meaningful contact, with monthly manual review.
