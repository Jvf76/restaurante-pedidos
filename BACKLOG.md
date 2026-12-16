# Restaurant ordering backlog

## ORD-001 — Accepted

Run `run_8da176923350` · Acceptance record `task_d33964d5a765`

Agent 02 validated the local ordering flow and corrected the fresh database instructions in `README.md`. Agent 03 verified pickup and delivery in Chrome, matching totals in checkout, manager and D1, and simulated notifications. Agent 04 verified the build and identified a setup sequencing issue. Agent 01 moved server startup after database initialization, checked the final sequence and accepted the item.

The original assignments finished before the Run was created. Their Orca reports are `msg_749e8f20238e` (implementation), `msg_aadc63ecc2f6` (QA) and `msg_2ac086c6958a` (review).

## ORD-002 — Accepted: daily rice and bean choices

Lead accepted after QA (`msg_f6eaa4e258d3`) and independent build and review (`msg_acbb5d290a39`). Orca task `task_f6328aa0d1b8` completed.

Run `run_8da176923350`, task `task_f6328aa0d1b8`. Agent 02 delivered manager-maintained rice and bean options and per-line order choices (`msg_35be9bd5e793`). Agent 03 has the independent QA assignment (`msg_09ab477e2c6d`). Verify two options per group and preservation of manager settings during upgrade and reseeding. Next: resolve confirmed findings, then Agent 04 review and build before acceptance. Local delivery only.
### ORD-002 correction round 1

QA blocked acceptance (`msg_383cd953afa3`). A documented upgrade overwrote customized products and replaying the seed reverted manager changes. Removing the selected alternative left only one choice. Stale checkout recovery also required reloading the page. Agent 02 received the correction (`msg_c825991a4ade`). Next: Agent 03 independently retests these cases, then Agent 04 reviews the corrected diff and build.

## ORD-003 — Accepted: edit meal choices in the cart

Agent 02 delivered per-line cart editing (`msg_67fb4d190a07`). Agent 03 independently verified desktop and mobile behavior (`msg_4cbe90a2a351`).

Agent 04 approved the scoped diff and verified the build (`msg_beecd5a78064`). Agent 01 accepted `task_bff4c46388d3`. Approved queue exhausted. Next action: await a new authorized item. Delivery is local.
### ORD-003 reference decision

Agent 02 identified PopPedidos (`msg_2d60c154029b`). The Padaria Central storefront showed a per-line Edit action. No order was submitted. The vendor FAQ (https://poppedidos.com/faq.html) describes paid plans. No official source repository or open-source license was identified. Implement cart editing with project code after ORD-002 acceptance. Keep neighborhood-based delivery pricing in this scope.
### ORD-002 correction retest

Agent 02 delivered correction 1 (`msg_08aacc2b2cb4`), reporting 19 database, 40 API and 18 browser checks passed. Agent 03 received the independent retest (`msg_8fcdb8f16b78`). Next: on QA pass, send the corrected diff to Agent 04 for review and build. ORD-003 waits for acceptance.
### ORD-002 correction round 2

Independent QA verified both original High fixes and stale-cart recovery (`msg_5d32aa7a3bef`). Acceptance remains pending: demo bootstrap reopened an empty configured store and reset its minimum order. Agent 02 has the targeted correction (`msg_7a56c6ec3d7f`). Next: QA verifies configured-store preservation and fresh bootstrap, then Agent 04 reviews the complete delivery.

Agent 02 delivered the bootstrap correction (`msg_d451dc4371ef`), reporting 29 database checks, 40 API checks and a passing build. Agent 03 received the independent retest (`msg_6ca2a32de404`). On pass, assign final diff and build review to Agent 04.

Independent QA passed all 12 final assertions across six fixtures (`msg_f6eaa4e258d3`). Agent 04 now owns final diff review, build verification and the README clarification (`msg_8ae039eca5f0`). Next: lead acceptance on a clean review, then dispatch ORD-003.
