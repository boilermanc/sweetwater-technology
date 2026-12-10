# Trace

Trace includes a public explainer, a presenter demo, an invited customer workspace and the original facilitator study library. The React/TypeScript UI, Node API, seed data and build live in this directory. The marketing site builds independently.

## Public explainer

The marketing site embeds a 37-second explainer and transcript in the homepage Trace section (`/#sweetwater-trace`) and on the dedicated Trace page (`/trace/#trace-explainer`). It introduces automation opportunities across business teams, works through a service request, and invites viewers to book a 20-minute demo. The MP4 and its poster live in `public/media/`. The editable HyperFrames project is `video-projects/trace-explainer` in the video workspace. The public `/trace/demo/` URLs point to the dedicated explainer.

## Presenter demo

Run `npm run demo:trace` and open [the walkthrough](http://127.0.0.1:4187/demo/walkthrough) or [the comparison screen](http://127.0.0.1:4187/demo/compare). The fictional painting example runs entirely in the browser. Try both accounts, decide when photos are required, publish the guide, then open the employee view. Restart demo restores the sample. This Vite preview serves the presentation only. The Trace Node service also serves the four demo routes from its production build.

## Invited customer pilot

For an offline customer journey, run `npm run dev:trace` and follow the printed customer pilot link. Use the printed fictional owner email. In local mode the temporary code file named in the terminal receives each sign-in code. Use separate tabs for the owner, contributor and reader. These are fictional local sessions.

On the hosted service, server-side Trellis Auth verifies emailed codes. For both **Confirm signup** and **Magic link** in the shared Trellis Auth project, select the Trace subject and HTML only when `{{ if eq .RedirectTo "https://trace.sweetwater.technology/" }}` matches. Allowlist that exact URL. The Trace subject is **Your Sweetwater Trace sign-in code**. Use [the Trace email template](../../templates/auth/trace-email-code.html) for its body. Keep each existing subject and body in its own `{{ else }}` branch and close it with `{{ end }}`. The shared SMTP sender remains project-wide. Verify with a sample code before rollout. The owner and team enter the emailed code in the workspace where they requested it.

The **Trace pilots** panel on the staff dashboard shows invitation or workflow status and available credits. Choose **Create workspace** to invite a business. Enter the company name and owner email, choose one or five workflow credits, and select **Create workspace**. Copy the private link and share it with the owner. The owner requests their own sign-in code from that link.

When a company and owner already have a workspace, Trace returns its link and preserves the original grant. An expired invitation for an owner who has yet to sign in is renewed. Creating or reopening a workspace sends no email.

To add workflow credits, select **Add credits** on the staff dashboard. Find the existing workspace by company and owner email. Review the owner and available balance, then confirm 1, 5, or 10 additional credits. The receipt shows the updated balance. If a grant times out, retry the same grant in that browser tab before starting another. A top-up sends no email and leaves existing workflows available.

The portal sends the signed-in staff member’s access token to Trace. Trace verifies the token and checks the same active membership and MFA policy as the portal against Trellis before provisioning. The hosting proxy must pass the Authorization header and allow OPTIONS requests from the Sweetwater website. The portal and Trace service are released separately. After both deployments finish, verify that the Trace endpoint accepts the portal preflight before testing the staff form.

For host maintenance, provision the business from the authorized host with its server-side `TRACE_TRELLIS_KEY`:

```sh
node --experimental-strip-types apps/trace/server/provision.ts WORKSPACE_UUID "Business name" OWNER_EMAIL 5 GRANT_UUID
```

Choose 1 or 5 workflows. Use a fresh UUID for each intentional package grant and retain that same grant UUID when retrying. Share the printed workspace link with the invited owner. Each confirmed study consumes one workflow. Contributors and readers use their assigned email and study link. The owner can revoke study access. Published versions remain available while the owner prepares revisions. No checkout runs during the pilot. Discuss the proposed $49 single or $199 five-pack privately during a demo.

## Guided interview

New owners start with the company profile. Enter the business name, type, location, service lines, team size and roles. A website is optional. Searching it sends the public domain to OpenAI web search and returns source-linked suggestions for review. Owners can enter details manually or apply individual suggestions and edit them before saving. Company setup uses no workflow credit.

List the interview participants by name and role. That roster is private to the owner. A new workflow can use the company's roster or its own selection. In the workflow's **Interview** tab, expand **Interview participants** to make changes. Invite contributors or readers separately in **Team** when they need sign-in access.

Start a workflow and describe where the job begins and ends. Choose **Start guided interview** for an opening question based on the company, workflow and participants' roles, or paste existing interview notes. Each answer informs the next follow-up. A draft needs evidence from notes or an answer. New guided interviews take a snapshot of the saved company details. Existing interviews retain their own context when the workspace profile changes. Use fictional details for a local demonstration.

When the owner requests AI assistance, the Trace server sends the workflow context, business profile, notes and previous answers to OpenAI. Supply `OPENAI_API_KEY` to the Node service. Local `npm run dev:trace` also reads the current checkout’s ignored `.env.local`. To use an env file from another checkout, build with `npm run build:trace` and run `node --env-file="PATH_TO_LOCAL_ENV" --experimental-strip-types apps/trace/server/start.ts --demo`. Keep the key server-side. The presentation server on port 4187 serves the scripted tour.

The owner can answer or skip a follow-up, or request a draft early. Trace moves to review when the model finds enough detail, repeats a previous question, or reaches 16 answered or skipped questions. Saving changes to the source profile or notes starts a fresh round and clears the current answers and draft. Earlier published versions remain available in the playbook.

In review, follow **Next** through ordered actions and **Yes** or **No** at a decision. Select a task to see the proposed assignment, why it fits, what the agent could do, and where a person would take over. Check the linked interview excerpt and edit the assignment and instructions before publishing. Readers see the approved instructions and rationale. Only the owner can view the interview evidence. The map documents proposed responsibilities. Connecting or executing those tasks is a separate implementation step.

Open **Automation map** from the owner workspace to compare tasks across workflows. Select an assignment to filter the map, then a task to inspect its responsibilities or open its workflow. Counts use the current interview draft when available and otherwise the latest playbook. Written steps without an assignment appear as **Unassessed**. The presenter demo includes a fictional example at `/demo/map/`.

## Run locally

From the repository root, use Node 22.18 or later and install the locked dependencies with `npm ci`.

```sh
npm run dev:trace
```

Open the launcher for **Clint** or **Sheree** named in the terminal. It opens the facilitator workspace on loopback port 4186. Keep each launcher private. Trace places them in the OS temporary directory and rotates all access links when the server restarts. The offline file store keeps fictional edits between restarts in the ignored `apps/trace/.trace-4186.local/` directory. Each port gets a separate file store. Run one server per store.

1. Open a seeded study, or select **New study**, choose a fictional client, enter a process name and save.
2. Add an interview answer or note in **Evidence**. A cleaned fictional PDF, text file, JPEG or PNG up to 1 MB can also be attached. Open a record to read or delete it.
3. In **Process map**, add the main steps first. Set a step’s path to an earlier main step to create an exception. Select a step to inspect its evidence. **Proposed** starts as a copy and retains its source revision. Document open questions on each map.
4. In **Plan**, save the findings and recommendations. Each change creates a new version. Prior versions retain their comments and approval.
5. Select **Reviewer preview** and open the named reviewer link in another tab. It shows that client’s maps and plans. A reviewer can see linked source titles, comment on the current plan and approve its exact version. The facilitator can refresh to see the record. Approval has no downstream action.

The original facilitator library uses server-generated access links and per-tab sessions. It has no real identity verification or invitations by email. Evidence bodies, raw attachments and facilitator actions require the facilitator session. Use fictional content throughout this library. Customer studies use the separate pilot entry point and verified membership.

## Trellis database

The hosted backend uses the **Sproutify Trellis** Supabase project (`horvjqqifgrzxesuxtfm`). The migration authority is the `sproutify-trellis` repository. It owns `supabase/migrations/20261119165427_sweetwater_trace_clients.sql`, its master-schema import and `tests/sweetwater-trace.sql`. Confirm the target through Switchboard before applying the migration. The Sweetwater repository has read-only management access.

Trace stores one row per client in `public.sw_trace_clients`. The seven discovery objects live inside that client’s payload. Row-level security is enabled, and browser roles have no table privileges. The Node API checks role, client and study before returning reviewer-safe fields. Each update checks the previous revision to prevent lost edits.

For an authorized activation, apply the reviewed migration in Trellis, then supply its server-side Supabase key as `TRACE_TRELLIS_KEY` through the hosting secret store. Run `npm run seed:trace` once to add the two fictional clients. Repeating the seed preserves existing rows. Startup performs a read-only check and fails if Trellis is unprepared. Only `npm run dev:trace` selects the offline file store. Never put the key in a Vite variable, a repository file or the browser.

## Verification

```sh
npm run test:trace
npm run lint
npm run build:trace
npm run build
```

With Playwright available, run `node --experimental-strip-types apps/trace/tests/browser.mjs` after the Trace build. Set `PLAYWRIGHT_MODULE` to the module entry point if Playwright is installed outside the repository. The test starts a disposable offline workspace and exercises both client journeys on mobile and desktop.

The Trace web build goes to `apps/trace/dist/`. The host serves that bundle and the authenticated `/api/` routes together. The marketing deployment publishes the root `dist/` directory.

## Subdomain handoff

The **Deploy Trace** GitHub Actions workflow builds and tests the app on a pull request. When the change reaches `main`, it deploys the Trace bundle over SFTP to the private Trace application root on Sweetwater's Plesk subscription. GitHub uses the existing `IONOS_HOST`, `IONOS_PORT`, `IONOS_USERNAME` and `IONOS_PASSWORD` secrets. The account needs write access to the Trace application directory. The workflow checks the server's public SSH fingerprint before authentication. The marketing site has a separate deployment workflow.

For a manual check, select **Actions → Deploy Trace → Run workflow** on `main` and leave **check_only** enabled. Clear it to deploy. A release restarts Trace through Passenger and checks the public map and protected workspace endpoint. For a tester smoke test, open [the public automation map](https://trace.sweetwater.technology/demo/map/) in a fresh browser, filter to **Agent + human**, and inspect a task's assignment and rationale. Use an invited owner account for the notes-to-draft interview.

The release stages files in a private directory under the application root and retains the previous runtime files in its `backup/` directory. If a public check fails, it restores those files and restarts Trace again. If recovery is interrupted, inspect the reported release directory before clearing `.trace-deploy-lock` or retrying. A service restart rotates facilitator launcher links.

The target origin is `https://trace.sweetwater.technology`. For an authorized private preview, use a Node-capable host and a TLS reverse proxy for that hostname. Build with `npm run build:trace` and start one service instance with `npm run start:trace`. The proxy must forward both page and API requests to `127.0.0.1:4186` (or `TRACE_PORT`), preserve the Authorization header, and keep the launcher and server source outside the document root. The operator retrieves the private launcher from the host, opens it on their computer and issues reviewer links from the study.

Validate that a fresh browser sees the access screen, a facilitator can open both fictional studies, and a reviewer link opens only the assigned client. Verify the customer pilot separately with invited test identities, including contributor submission, owner publication and private reader access. To withdraw a preview, disable the Trace virtual host and stop the Trace process. Retain the Trellis table and saved data during rollback.
