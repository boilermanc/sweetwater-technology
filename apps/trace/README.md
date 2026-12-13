# Trace

Trace includes a public explainer, a presenter demo, an invited customer workspace and the original facilitator study library. The React/TypeScript UI, Node API, seed data and build live in this directory. The marketing site builds independently.

## Public explainer

The marketing site embeds a 37-second explainer and transcript on the dedicated Trace page (`/trace/#trace-explainer`). It introduces automation opportunities across business teams, works through a service request, and invites viewers to book a 20-minute demo. The MP4 and its poster live in `public/media/`. The editable HyperFrames project is `video-projects/trace-explainer` in the video workspace. The public `/trace/demo/` URLs point to the dedicated explainer. The homepage and **Free Resources** link to the Trace page. When online scheduling is unavailable, the request form accepts availability and a time zone separately from the optional workflow example.

## Presenter demo

Run `npm run demo:trace` and open [the walkthrough](http://127.0.0.1:4187/demo/walkthrough) or [the comparison screen](http://127.0.0.1:4187/demo/compare). The fictional painting example runs entirely in the browser. Try both accounts, decide when photos are required, publish the guide, then open the employee view. Use browser Back and Forward to revisit the demo screens. Opening a task from the demo map keeps the current example in the same tab, even if session storage is unavailable. Restart demo restores the sample. This Vite preview serves the presentation only. The Trace Node service also serves the four demo routes from its production build.

## Business text

Trace asks authors to remove emoji before submitting new business text, including profile details, walkthroughs, playbooks, facilitator notes, demo edits and booking requests. Accented names, non-English writing, ordinary digits, currency signs and text trademarks are supported. Trace keeps rejected text available for correction. Existing records, source excerpts and file contents are not rewritten.

## Invited customer pilot

The invited workspace uses session storage in the current tab. When the browser blocks it, the sign-in screen explains how to allow site data or reopen the invitation in another browser. Trace does not move the sign-in token to a different store.

For an offline customer journey, run `npm run dev:trace` and follow the printed customer pilot link. Use the printed fictional owner email. In local mode the temporary code file named in the terminal receives each sign-in code. Use separate tabs for the owner, contributor and reader. These are fictional local sessions.

On the hosted service, server-side Trellis Auth verifies emailed codes. For both **Confirm signup** and **Magic link** in the shared Trellis Auth project, select the Trace subject and HTML only when `{{ if eq .RedirectTo "https://trace.sweetwater.technology/" }}` matches. Allowlist that exact URL. The Trace subject is **Your Sweetwater Trace sign-in code**. Use [the Trace email template](../../templates/auth/trace-email-code.html) for its body. Keep each existing subject and body in its own `{{ else }}` branch and close it with `{{ end }}`. The shared SMTP sender remains project-wide. Verify with a sample code before rollout. The owner and team enter the emailed code in the workspace where they requested it.

The **Trace pilots** panel on the staff dashboard shows invitation or workflow status and available credits. Choose **Create workspace** to invite a business. Enter the company name and owner email, choose one or five workflow credits, and select **Create workspace**. Copy the private link and share it with the owner. The owner requests their own sign-in code from that link.

When a company and owner already have a workspace, Trace returns its link and preserves the original grant. An expired invitation for an owner who has yet to sign in is renewed. Creating or reopening a workspace sends no email. To renew an expired owner invitation, use **Renew invitation** in the company's row, verify the owner email and share the returned link. This action targets the existing workspace without issuing new credits.

To add workflow credits, choose **Add credits** on the relevant company row and verify the owner email. The general **Add credits** action also accepts a company name and owner email. If more than one workspace matches, use the specific row to select the intended workspace. Review the owner and available balance, then confirm 1, 5, or 10 additional credits. The receipt shows the updated balance. If a grant times out, retry the same grant in that browser tab before starting another. A top-up sends no email and leaves existing workflows available.

The portal sends the signed-in staff member’s access token to Trace. Trace verifies the token and checks the same active membership and MFA policy as the portal against Trellis before provisioning. The hosting proxy must pass the Authorization header and allow OPTIONS requests from the Sweetwater website. The portal and Trace service are released separately. After both deployments finish, verify that the Trace endpoint accepts the portal preflight before testing the staff form.

For host maintenance, provision the business from the authorized host with its server-side `TRACE_TRELLIS_KEY`:

```sh
node --experimental-strip-types apps/trace/server/provision.ts WORKSPACE_UUID "Business name" OWNER_EMAIL 5 GRANT_UUID
```

Choose 1 or 5 workflows. Use a fresh UUID for each intentional package grant and retain that same grant UUID when retrying. Share the printed workspace link with the invited owner. Each confirmed study consumes one workflow. Contributors and readers use their assigned email and study link. The owner can revoke study access. Published versions remain available while the owner prepares revisions. No checkout runs during the pilot. Discuss the proposed $49 single or $199 five-pack privately during a demo.

## Starting and publishing a workflow

**Guided interview** supports a solo owner. **Collect team walkthroughs** lets the owner and a teammate describe the same job separately. Both paths are available within the same workflow. One credit is spent at creation. **Edit workflow details** lets an owner correct the name, trigger and finish without another credit. Published versions retain their original details.

During a walkthrough, open **See a sample walkthrough** for a worked example. Trace points out exact repeats, unfinished lines and a step that only restates the start or finish. These prompts are suggestions. You can keep a short procedure or a deliberate repeat.

In **Team**, grant contributor or reader access, then use **Email link** or **Copy link** to send it yourself. Check **Workflow access** for submitted walkthroughs. Granting a different role to an existing member replaces their current role. Renew expired invitations before sharing them again. A reader who signs in before publication sees a waiting screen. They can check that same link when the owner publishes. When a reader or contributor returns to a background tab, Trace checks current access and refreshes the view. A changed role closes the old form. Removing access prevents further saves. Owners returning to Workflows, Automation map or Team also see current information when the view has no pending edits.

In **Compare**, read the complete walkthroughs and save the team’s instructions, including the exception if applicable. If anyone reported an exception and you leave the rule blank, review those cases before publishing. Either add the rule or confirm that the usual steps cover them or the reports don’t apply. A question alone can be saved and shared with contributors. Complete both sides of a rule and resolve any open question before assessing those written instructions. A revised submission requires the owner to review the changes and save the decision again. An open question to contributors must be resolved before publishing written instructions. Use **Playbook** to publish the written version after both the owner and a teammate have submitted walkthroughs. An interview decision tree can instead be reviewed and published in **Interview**. Both types share the same version history. **Read playbook** opens the latest publication. A partial exception leads back to **Compare**, and an unanswered opening interview question can be resumed from the workflow list. **Review playbook** in Compare opens the written draft even when the last publication was a decision tree.

Before publishing, use **Try as a reader** to check the draft against a recent case. In a decision tree, choose **Edit this task** from the preview to return directly to that task. Previewing shares nothing and does not save changes. After publishing, open the current playbook and choose **Share with readers** to open Team with reader access selected. Refreshing or recovering the form retains the selected role. Confirm the role before granting access, then send the link yourself. If you saved only a question for contributors, clear the question and save the decision to resolve it.

In a published playbook, choose **Follow step by step** for a single instruction at a time. Written steps include the approved exception. Decision trees follow the reader’s Yes or No choices. Go back to reconsider a decision or return to the full playbook. Progress lasts only in this view. Trace never records these choices. Printing includes the full published procedure.

Select **Assess these steps for automation** to bring the instructions and selected walkthroughs into an editable interview. Check the notes for sensitive details before requesting suggestions. Member email addresses are not added as source labels. The notes themselves may contain personal information. Save the notes and choose **Draft decision tree** or ask a follow-up. No extra credit is required. Owners may inspect the source submissions for a written version, but the print view omits them.

When a teammate corrects a walkthrough, go to **Compare** to resolve the difference before assessing the working instructions. You can also use **Assess current walkthroughs** to select individual accounts. Existing publications remain available. Trace records the selected sources and checks them again when you ask for a suggestion or publish an interview tree. If they changed, check the latest material and update the assessment. Other independent interviews can continue.

Keeping existing notes preserves any redactions when you choose the same source again. Uncheck **Include existing interview notes** to start from the original text. Labels such as “Draft instructions” identify the source. They cannot serve as supporting interview excerpts by themselves.

If you paste more text than a walkthrough, exception, interview or task can accept, Trace keeps the full text on screen and shows how much to remove before saving. Finish or save edits before switching sections. If another person changes the same draft, **Reload the saved version** retrieves the latest data and keeps a temporary text copy of the attempted edit for comparison. Copy across what you need before leaving the page. Unrelated invitation claims do not invalidate an open walkthrough.

If a sign-in expires during a save, keep the tab open, sign in again with the same account and retry. Trace keeps unsubmitted edits in this tab while checking access. Closing or reloading the tab will lose the unsaved text. If a connection fails, retry the same request before starting a new workflow. An identical creation retry uses the original credit. A retry of the most recent workflow save can also recover a lost confirmation.

## Guided interview

No transcript is required. Start with one recent job or select **Add notes instead** while the first question is open. If every question is skipped, add notes before drafting the tree. Review skipped questions and compare each task to its evidence with **Next to review**. Trace prompts you when both branches start with the same text or the agent and reviewer receive the same instructions. Check whether the roles need a clearer handoff. Owners decide what is correct for the business.

New owners start with the company profile. Enter the business name, type, location, service lines, team size and roles. A website is optional. Searching it sends the public domain to OpenAI web search and returns source-linked suggestions for review. Owners can enter details manually or apply individual suggestions and edit them before saving. Company setup uses no workflow credit.

Type your own business description. For recognized plumbing, painting and salon types, you can pick relevant service and role suggestions or enter your own. An exact match on a type or a listed service can also open an optional workflow example. Mixed matches and unfamiliar businesses get open questions. Examples never fill in the procedure. Any business can describe a different job, and the interviewer uses the actual workflow and answers to decide what to ask next.

List the interview participants by name and role. That roster is private to the owner. A new workflow can use the company's roster or its own selection. In the workflow's **Interview** tab, expand **Interview participants** to make changes. Invite contributors or readers separately in **Team** when they need sign-in access.

Start a workflow and describe where the job begins and ends. Choose **Start guided interview** for an opening question based on the company, workflow and participants' roles, or paste existing interview notes. Each answer informs the next follow-up. A draft needs evidence from notes or an answer. New guided interviews take a snapshot of the saved company details. Existing interviews retain their own context when the workspace profile changes. Use fictional details for a local demonstration.

Use **Ask me a different question** to replace an unanswered prompt or **Choose a topic to explore** to focus the next question. Pick a topic or type your own. The topic guides one question. Only notes and answers supply source excerpts for the draft. Review the excerpts yourself because a citation alone cannot establish that a proposed task or assignment is correct.

Use **Explore a gap in this draft** after saving edits to ask another question before the question limit. **Keep current draft** returns to the earlier version. **Use answer and redraft** asks for confirmation and replaces the working draft, including manual edits, only once generation succeeds. **Restore previous draft** lets you recover the previous tree while keeping the new answer. This recovery copy is private to the owner and is cleared on publication or a fresh interview. Published versions remain available.

When the owner requests AI assistance, the Trace server sends the workflow context, business profile, participant roles, notes, interview history and any selected topic or question being replaced to OpenAI. Supply `OPENAI_API_KEY` to the Node service. Local `npm run dev:trace` also reads the current checkout’s ignored `.env.local`. To use an env file from another checkout, build with `npm run build:trace` and run `node --env-file="PATH_TO_LOCAL_ENV" --experimental-strip-types apps/trace/server/start.ts --demo`. Keep the key server-side. The presentation server on port 4187 serves the scripted tour.

The owner can answer or skip a follow-up, or request a draft early. Trace moves to review when the model finds enough detail, repeats a previous question, or reaches 16 answered or skipped questions. When revising an existing interview, review the notes before saving changes to the profile or notes. Starting a fresh round clears the current answers and draft tree. Cancel the edits to keep them. Earlier published versions remain available in the playbook.

In review, follow **Next** through ordered actions and **Yes** or **No** at a decision. Select a task to see the proposed assignment, why it fits, what the agent could do, and where a person would take over. Check the linked interview excerpt and edit the assignment and instructions before publishing. You can switch roles and back before saving without retyping the original responsibilities. Saving uses only the responsibilities for the selected role. **Go to field** takes you to an incomplete task. Readers see the approved instructions and rationale. Only the owner can view the interview evidence. The map documents proposed responsibilities. Connecting or executing those tasks is a separate implementation step.

Use **Estimate time saved** on a proposed trial to compare staff minutes per case before and during the test. Include setup, review and corrections. Trace multiplies the difference by monthly cases reaching that task. It shows added time when the trial is slower. The numbers are temporary and reset when you switch tasks. A workflow can stay entirely with people.

Open **Automation map** from the owner workspace to compare tasks across workflows. Select an assignment to filter the map, then a task to inspect its responsibilities or open its workflow. Counts use the active interview draft, then the latest playbook or the available written draft. An unchanged tree from a previous version stays in history after a written version replaces it. Written steps without an assignment appear as **Unassessed** and link to the assessment flow. The suggested trial prioritizes a shared task with a human checkpoint, then an agent task. It skips incomplete proposals and identical shared responsibilities and uses workflow order within each group. Filtering the map does not change the recommended first step for a workflow. **Print test sheet** gives the reviewer a ten-case worksheet for comparing time, corrections and missed exceptions. Use copies from the decision path printed on the sheet. Record the expected result before testing. Revise the rule and retest after any error or missed exception. Reconsider the handoff when it saves no time. A recommendation is a starting point for a manual trial. No external systems are connected or operated. The presenter demo includes a fictional example at `/demo/map/`.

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

With Playwright available, run `node --experimental-strip-types apps/trace/tests/browser.mjs` after the Trace build. Set `PLAYWRIGHT_MODULE` to the module entry point if Playwright is installed outside the repository. Also run `node --experimental-strip-types apps/trace/tests/pilot-browser.mjs` for the invited owner, contributor and reader journeys. Run `node --experimental-strip-types apps/trace/tests/business-browser.mjs` for the plumbing, painting and salon journeys, including custom topics, redrafting and estimated time. Run `node --experimental-strip-types apps/trace/tests/assessment-browser.mjs` for the changed-approval scenario, from an updated walkthrough through to an invited reader. These browser checks use disposable offline workspaces. The Trace test suite also checks interview requests and evidence across twelve fictional businesses. Scripted model responses check the integration. Use a live pilot with owner review to assess question and recommendation quality. Run `node --experimental-strip-types apps/trace/tests/demo-navigation.mjs` against the Trace build to check the presenter tour. From the repository root, run `node scripts/trace-booking-browser.mjs` for public demo booking and `node scripts/trace-staff-browser.mjs` for staff invitations and credits. Both use local mocks.

The Trace web build goes to `apps/trace/dist/`. The host serves that bundle and the authenticated `/api/` routes together. The marketing deployment publishes the root `dist/` directory.

## Subdomain handoff

The **Deploy Trace** GitHub Actions workflow builds and tests the app on a pull request. When the change reaches `main`, it deploys the Trace bundle over SFTP to the private Trace application root on Sweetwater's Plesk subscription. GitHub uses the existing `IONOS_HOST`, `IONOS_PORT`, `IONOS_USERNAME` and `IONOS_PASSWORD` secrets. The account needs write access to the Trace application directory. The workflow checks the server's public SSH fingerprint before authentication. The marketing site has a separate deployment workflow.

For a manual check, select **Actions → Deploy Trace → Run workflow** on `main` and leave **check_only** enabled. The check verifies that the local release contains the referenced scripts and styles and that the remote layout is ready. Clear **check_only** to deploy. A release restarts Trace through Passenger, checks the public map and protected workspace endpoint, and compares the served JavaScript and CSS files with the build, including their content types and bytes. For a tester smoke test, open [the public automation map](https://trace.sweetwater.technology/demo/map/) in a fresh browser, filter to **Agent + human**, and inspect a task's assignment and rationale. Use an invited owner account for the notes-to-draft interview.

The release stages files in a private directory under the application root and retains the previous runtime files in its `backup/` directory. If a public check fails, it restores those files and restarts Trace again. If recovery is interrupted, inspect the reported release directory before clearing `.trace-deploy-lock` or retrying. A service restart rotates facilitator launcher links.

The target origin is `https://trace.sweetwater.technology`. For an authorized private preview, use a Node-capable host and a TLS reverse proxy for that hostname. Build with `npm run build:trace` and start one service instance with `npm run start:trace`. The proxy must forward both page and API requests to `127.0.0.1:4186` (or `TRACE_PORT`), preserve the Authorization header, and keep the launcher and server source outside the document root. The operator retrieves the private launcher from the host, opens it on their computer and issues reviewer links from the study.

Validate that a fresh browser sees the access screen, a facilitator can open both fictional studies, and a reviewer link opens only the assigned client. Verify the customer pilot separately with invited test identities, including contributor submission, owner publication and private reader access. To withdraw a preview, disable the Trace virtual host and stop the Trace process. Retain the Trellis table and saved data during rollback.
