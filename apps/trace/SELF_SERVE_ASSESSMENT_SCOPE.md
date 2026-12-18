# Sweetwater Trace: self-serve business assessment

Status: Proposal for review. No changes to the product, pricing, or deployment are approved by this document.

## What we want to offer

Help a small service business see how work moves across the company, where it gets stuck, and what is worth automating first. Map the business broadly; only go deep where the owner’s answers point to a real problem. The first fix is not the limit of the assessment.

Test **$75 one-time for one company workspace and a self-serve assessment**. This is a pricing hypothesis, not a published price. The owner can move across the business areas, pause, and come back without buying a credit for each area. Decide pilot usage limits and access duration before promising unlimited use. Keep the existing demo. A facilitated assessment or implementation is a separate service, not included with the self-serve purchase.

## What Trace already does

- An invited owner signs in by email code. Sweetwater manually provisions the workspace and grants workflow credits. No pilot checkout.
- Company setup captures business type, services, team size, and roles. Optional website suggestions are reviewed by the owner.
- The owner picks and defines a workflow, then starts a guided interview or collects walkthroughs. Company details, participant roles, and prior answers inform follow-up questions.
- Trace drafts an evidence-linked process map with agent and human responsibilities. The owner can review and publish a workflow and compare assignments across workflows in the automation map.

Company setup and adaptive interview changes [merged](https://github.com/boilermanc/sweetwater-technology/pull/20) and [deployed](https://github.com/boilermanc/sweetwater-technology/actions/runs/47377087794). This scope is based on the existing code and deployment evidence, not a fresh signed-in production test.

## Proposed owner journey

1. **Describe the company.** Reuse the current company setup. Suggest a small, editable set of relevant areas, such as intake, estimates, scheduling, service delivery, invoicing, and follow-up. Treat these as suggestions, not facts. Let the owner add or skip an area and resume later.
2. **Screen broadly, then follow the friction.** Ask one plain question per area before opening a deeper interview. For example, if a plumber says invoicing is slow, ask about the last completed job: who knew it was done, what the office needed, and where it waited. Use an answer to prefill a proposed workflow with a start and end, then let the owner confirm or edit it. Reuse the existing interview and evidence model.
3. **Show the owner what to fix first.** Produce a readable, ranked assessment across the areas reviewed. Each recommendation should describe the bottleneck, cite the supporting answer, state what an agent could take over and what remains human, and explain the rank using the observed frequency, impact, and effort where known. Mark missing evidence and skipped areas. Do not invent savings or claim that a suggested agent is already working.
4. **Offer an optional implementation handoff.** Put “Get a quote to fix this” next to each recommendation. Preview the selected finding and any supporting detail the owner chooses to share before submitting it to Sweetwater. Share only what they approve, never the whole workspace by default. No automatic build, external send, or sales follow-up on report generation.

## Build order and acceptance

**Phase 1: prove the assessment with an invited owner.** Keep current provisioning and do not add payments. Use a fictional service business for QA, then confirm one invited owner can complete the assessment unassisted. Check that the owner can edit the suggested areas, skip and resume, start a workflow without defining it from scratch, and reach a ranked report with evidence and a concrete first fix. Confirm that a separate workspace cannot read the owner’s answers or report. The report must stand on its own even if the owner never requests a quote.

**Phase 2: add the handoff and paid front door.** Verify consent, minimal disclosure, and delivery of one quote request before connecting checkout. Test checkout in test mode: verified payment creates one entitled workspace, retry creates no duplicate, and canceled or failed payment grants no access. Preserve existing invited workspaces. Confirm the actual package, limits, and post-purchase support before using live payments.

Measure whether owners finish without help, identify a fix worth taking, and request implementation. Validate that before expanding to more industries, automating delivery, or building a larger platform.

## Out of scope

Live checkout, production changes, autonomous execution, customer outreach, and exhaustive procedure documentation are not part of this scope PR.
