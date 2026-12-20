# Current work on dev

Use the [product priorities](#product-priorities) and [existing product queue](#existing-product-work) for ongoing work.

The [verified baseline](framework-v5-transition.md) at 8c1445d includes #145–156. Preserve its controls and open player checks. Historical ticket status alone does not establish coverage. Apply [ADR 0013](adr/0013-decision-ownership.md) and [decision checks](quality.md#decision-checks).

## Product priorities

Work directly on dev by individual issue. This order supersedes older delivery rankings. Preserve the [existing dependencies](#existing-product-work) and the [regression cases](quality.md#audit-regression-cases). Only the affected decision waits for its prerequisite.

| Priority | Work in order | Evidence required |
| --- | --- | --- |
| P0 | [#178](https://github.com/Niipazzo/Poe2_Savant/issues/178) Preview build losses across leagues | Compare both release scopes before relying on a build-impact report. |
| P1 | [#179](https://github.com/Niipazzo/Poe2_Savant/issues/179) Resolve surviving variants consistently | Equivalent selectors agree before exposing variant guidance in #39 and #41. |
| P1 | #4, #33, #5, #35–37, #39 | Begin current boots evidence immediately. Review bases, tier bounds, spawn rules and new identities. Verify independent activation and identify missing coverage. |
| P2 | #7–9, #30–32, #24, #52, #62, #46, #63 | Collect permitted observations in parallel. Require explicit payment and budget units, fresh conversions and separate asks from sales. |
| P2 | #6, #38, #40–43, #11, #44, #10, #45, #58, #61, #72 | Compare actual scans with simulated branches. Verify specialized mechanics and recovery before using their outcomes for profit advice. |
| P3 | #29, #20, #65, #69, #64, #66, #67 | Expand build intelligence and calibration as evidence accumulates. Keep sharing optional. |

**First player workflow.** Inspect current boots, explain the rolls, estimate sale value, compare a supported craft, record the manual result and rescan. Show Manual Review with the missing evidence wherever the decision is uncertain. Repeat on a second class to test reuse. Run #1–3, #12, #18 and #27 alongside the workflow as applicable. Keep #48 conditional on source permission.

**Audit baseline.** At 616bc63 the bundled detailed pool contained 40 tiers across six boots groups. The seed had 16 action records, zero reviewed economic outcome sets and zero active builds. These counts describe the bundled inventory only. The [offline checks](decision-verification.md#crafting-and-evidence) do not establish live coverage.

## Audit follow-ups

The [P0 regressions](decision-verification.md#valuation-and-retirement) and [remaining audit checks](decision-verification.md#crafting-and-evidence) are implemented on dev. Keep these cases when extending the product. GitHub review status is separate.

| Priority | Task | Implementation | Existing issues |
| --- | --- | --- | --- |
| P0 | [#170](https://github.com/Niipazzo/Poe2_Savant/issues/170) Prevent fees from creating false valuation conflicts | Fixed on dev, awaiting review | [#162](https://github.com/Niipazzo/Poe2_Savant/issues/162), [#168](https://github.com/Niipazzo/Poe2_Savant/issues/168), [#10](https://github.com/Niipazzo/Poe2_Savant/issues/10), [#44](https://github.com/Niipazzo/Poe2_Savant/issues/44) |
| P0 | [#171](https://github.com/Niipazzo/Poe2_Savant/issues/171) Show builds and other indirect dependants before retiring knowledge | Fixed on dev, awaiting review | [#157](https://github.com/Niipazzo/Poe2_Savant/issues/157), [#166](https://github.com/Niipazzo/Poe2_Savant/issues/166), [#160](https://github.com/Niipazzo/Poe2_Savant/issues/160), [#37](https://github.com/Niipazzo/Poe2_Savant/issues/37) |
| P1 | [#172](https://github.com/Niipazzo/Poe2_Savant/issues/172) Use one transition result for detailed crafting and recovery | Implemented on dev | [#164](https://github.com/Niipazzo/Poe2_Savant/issues/164), [#165](https://github.com/Niipazzo/Poe2_Savant/issues/165), [#41](https://github.com/Niipazzo/Poe2_Savant/issues/41), [#43](https://github.com/Niipazzo/Poe2_Savant/issues/43) |
| P1 | [#173](https://github.com/Niipazzo/Poe2_Savant/issues/173) Remove Alchemy and Chaos identity checks from generic crafting | Implemented on dev | [#163](https://github.com/Niipazzo/Poe2_Savant/issues/163), [#39](https://github.com/Niipazzo/Poe2_Savant/issues/39), [#40](https://github.com/Niipazzo/Poe2_Savant/issues/40) |
| P1 | [#174](https://github.com/Niipazzo/Poe2_Savant/issues/174) Compare refusal reasons and confidence under adverse evidence | Implemented on dev | [#168](https://github.com/Niipazzo/Poe2_Savant/issues/168), [#169](https://github.com/Niipazzo/Poe2_Savant/issues/169), [#162](https://github.com/Niipazzo/Poe2_Savant/issues/162) |
| P1 | [#175](https://github.com/Niipazzo/Poe2_Savant/issues/175) Prepare a reviewable patch update from permitted source evidence | Implemented on dev | [#4](https://github.com/Niipazzo/Poe2_Savant/issues/4), [#33](https://github.com/Niipazzo/Poe2_Savant/issues/33), [#35](https://github.com/Niipazzo/Poe2_Savant/issues/35), [#36](https://github.com/Niipazzo/Poe2_Savant/issues/36), [#37](https://github.com/Niipazzo/Poe2_Savant/issues/37), [#166](https://github.com/Niipazzo/Poe2_Savant/issues/166) |
| P2 | [#176](https://github.com/Niipazzo/Poe2_Savant/issues/176) Confine historical currency aliases to import and presentation | Implemented on dev | [#159](https://github.com/Niipazzo/Poe2_Savant/issues/159), [#24](https://github.com/Niipazzo/Poe2_Savant/issues/24), [#31](https://github.com/Niipazzo/Poe2_Savant/issues/31) |
| P2 | [#177](https://github.com/Niipazzo/Poe2_Savant/issues/177) Verify source contracts when integrating the next evidence provider | Implemented on dev | [#161](https://github.com/Niipazzo/Poe2_Savant/issues/161), [#52](https://github.com/Niipazzo/Poe2_Savant/issues/52), [#62](https://github.com/Niipazzo/Poe2_Savant/issues/62), [#65](https://github.com/Niipazzo/Poe2_Savant/issues/65) |

Follow [ADR 0014](adr/0014-evidence-and-impact.md) and [the acceptance cases](quality.md#audit-regression-cases). Keep the [previous verification](decision-verification.md) as a baseline. The new cases cover combinations that those controls missed.

## Previous audit tasks

### Ready work and dependencies

This table preserves the original implementation order for tracing regressions. Use the verification report to check what shipped.

P0 protects advice and saved state. P1 removes divergent decisions and improves release review. P2 combines those results into broader regression exercises. “Ready” means no additional audit prerequisite. Related issues retain their original acceptance criteria.

| Priority | Task | Needs | Related work |
| --- | --- | --- | --- |
| P0 | [#157](https://github.com/Niipazzo/Poe2_Savant/issues/157) Prevent retired resources from resurfacing in advice | Ready | [#153](https://github.com/Niipazzo/Poe2_Savant/issues/153), [#104](https://github.com/Niipazzo/Poe2_Savant/issues/104), [#11](https://github.com/Niipazzo/Poe2_Savant/issues/11) |
| P0 | [#158](https://github.com/Niipazzo/Poe2_Savant/issues/158) Recover interrupted knowledge activation safely | Ready | [#154](https://github.com/Niipazzo/Poe2_Savant/issues/154), [#2](https://github.com/Niipazzo/Poe2_Savant/issues/2), [#11](https://github.com/Niipazzo/Poe2_Savant/issues/11) |
| P0 | [#159](https://github.com/Niipazzo/Poe2_Savant/issues/159) Remove implicit currency units from downstream decisions | Ready | [#147](https://github.com/Niipazzo/Poe2_Savant/issues/147), [#7](https://github.com/Niipazzo/Poe2_Savant/issues/7), [#9](https://github.com/Niipazzo/Poe2_Savant/issues/9), [#24](https://github.com/Niipazzo/Poe2_Savant/issues/24), [#31](https://github.com/Niipazzo/Poe2_Savant/issues/31) |
| P1 | [#160](https://github.com/Niipazzo/Poe2_Savant/issues/160) Use the same build scoring rules in Studio and the SDK | Ready | [#152](https://github.com/Niipazzo/Poe2_Savant/issues/152), [#29](https://github.com/Niipazzo/Poe2_Savant/issues/29), [#65](https://github.com/Niipazzo/Poe2_Savant/issues/65) |
| P1 | [#161](https://github.com/Niipazzo/Poe2_Savant/issues/161) Share provider selection and failure behavior across consumers | Ready | [#146](https://github.com/Niipazzo/Poe2_Savant/issues/146), [#8](https://github.com/Niipazzo/Poe2_Savant/issues/8), [#30](https://github.com/Niipazzo/Poe2_Savant/issues/30), [#52](https://github.com/Niipazzo/Poe2_Savant/issues/52) |
| P1 | [#162](https://github.com/Niipazzo/Poe2_Savant/issues/162) Apply one valuation policy to inspection and craft returns | [#159](https://github.com/Niipazzo/Poe2_Savant/issues/159) | [#151](https://github.com/Niipazzo/Poe2_Savant/issues/151), [#10](https://github.com/Niipazzo/Poe2_Savant/issues/10), [#44](https://github.com/Niipazzo/Poe2_Savant/issues/44), [#66](https://github.com/Niipazzo/Poe2_Savant/issues/66) |
| P1 | [#163](https://github.com/Niipazzo/Poe2_Savant/issues/163) Compose specialized orb behavior from reviewed records | Ready | [#149](https://github.com/Niipazzo/Poe2_Savant/issues/149), [#39](https://github.com/Niipazzo/Poe2_Savant/issues/39), [#40](https://github.com/Niipazzo/Poe2_Savant/issues/40) |
| P1 | [#164](https://github.com/Niipazzo/Poe2_Savant/issues/164) Model protected changes and tier constraints in public simulation | Ready | [#150](https://github.com/Niipazzo/Poe2_Savant/issues/150), [#38](https://github.com/Niipazzo/Poe2_Savant/issues/38), [#41](https://github.com/Niipazzo/Poe2_Savant/issues/41) |
| P1 | [#165](https://github.com/Niipazzo/Poe2_Savant/issues/165) Share crafting outcomes across preview, simulation and recovery | [#163](https://github.com/Niipazzo/Poe2_Savant/issues/163), [#164](https://github.com/Niipazzo/Poe2_Savant/issues/164) | [#117](https://github.com/Niipazzo/Poe2_Savant/issues/117), [#135](https://github.com/Niipazzo/Poe2_Savant/issues/135), [#43](https://github.com/Niipazzo/Poe2_Savant/issues/43), [#58](https://github.com/Niipazzo/Poe2_Savant/issues/58) |
| P1 | [#166](https://github.com/Niipazzo/Poe2_Savant/issues/166) Review release differences before publishing current knowledge | Ready | [#148](https://github.com/Niipazzo/Poe2_Savant/issues/148), [#37](https://github.com/Niipazzo/Poe2_Savant/issues/37), [#35](https://github.com/Niipazzo/Poe2_Savant/issues/35) |
| P1 | [#167](https://github.com/Niipazzo/Poe2_Savant/issues/167) Catch duplicate decision logic at consumer boundaries | Ready | [#112](https://github.com/Niipazzo/Poe2_Savant/issues/112), [#145](https://github.com/Niipazzo/Poe2_Savant/issues/145), [#120](https://github.com/Niipazzo/Poe2_Savant/issues/120) |
| P2 | [#168](https://github.com/Niipazzo/Poe2_Savant/issues/168) Prove equivalent decisions through independent and packaged clients | [#159](https://github.com/Niipazzo/Poe2_Savant/issues/159), [#160](https://github.com/Niipazzo/Poe2_Savant/issues/160), [#161](https://github.com/Niipazzo/Poe2_Savant/issues/161), [#162](https://github.com/Niipazzo/Poe2_Savant/issues/162), [#165](https://github.com/Niipazzo/Poe2_Savant/issues/165), [#167](https://github.com/Niipazzo/Poe2_Savant/issues/167) | [#156](https://github.com/Niipazzo/Poe2_Savant/issues/156), [#138](https://github.com/Niipazzo/Poe2_Savant/issues/138), [#144](https://github.com/Niipazzo/Poe2_Savant/issues/144) |
| P2 | [#169](https://github.com/Niipazzo/Poe2_Savant/issues/169) Rehearse a destructive league change on unchanged binaries | [#157](https://github.com/Niipazzo/Poe2_Savant/issues/157), [#158](https://github.com/Niipazzo/Poe2_Savant/issues/158), [#166](https://github.com/Niipazzo/Poe2_Savant/issues/166), [#168](https://github.com/Niipazzo/Poe2_Savant/issues/168) | [#156](https://github.com/Niipazzo/Poe2_Savant/issues/156), [#121](https://github.com/Niipazzo/Poe2_Savant/issues/121), [#12](https://github.com/Niipazzo/Poe2_Savant/issues/12) |

## Existing product work

Use the existing tickets for these outcomes. Apply a dependency only to the affected decision. Evidence gathering, UI inspection and manual validation can proceed independently.

| Work | What changes |
| --- | --- |
| #4, #5, #33, #35–37 | Keep discovery and verification here. Use #166 to review differences before publishing and #157 to propagate confirmed removals. |
| #7–9, #24, #30–32, #48, #52 | Use #159 for all money and #161 for source selection. Keep optional capture local. Additional providers need their own access review. |
| #6, #38–43, #61, #72 | Feed verified pools and recipes into #163–165. Compare predicted odds with confirmed attempts separately. |
| #20, #29, #65 | Apply #160 to personal targets. Keep trade search, adoption and demand collection independent of pricing. |
| #10, #44, #45, #58 | Use #162 and #165 for returns and recommendations. Review #52 before #58. Model-backed comparisons in #45 require #66. |
| #2, #11, #46, #62, #63 | Apply #157–159 to pending sessions, upgrades and receipts. Preserve the independent #62 checkout. Review #46 and #62 before #63. |
| #64, #66, #67, #69 | Review #62, #63 and #69 before #64. Require calibration before #66. Sharing stays optional. |
| #1, #3, #12, #18, #27, #52 | Keep installation, hotkeys, live focus, recognition and [player checks](application-v2-transition.md#player-checks) separate from synthetic proof in #168–169. |

## Baseline traceability

| Original issue | Remaining verification or integration |
| --- | --- |
| #145, #155 | #167, #168 |
| #146 | #161 |
| #147 | #159 |
| #148 | #166 |
| #149 | #163 |
| #150 | #164, #165 |
| #151 | #162 |
| #152 | #160 |
| #153 | #157 |
| #154 | #158 |
| #156 | #168, #169 |
