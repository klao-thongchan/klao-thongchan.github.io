# Agent text audit — 4 December 2026

The registered quality rule selects **C, zero repository instructions**. All three conditions scored **9/10 in every replicate**. Root `AGENTS.md`, the promotion SOP, both vendor guides, the archive guide and ten narrative architecture JSON files were removed. The public README now contains identity and live links only (336 bytes). Human issue prompts became required GitHub issue-form fields; legal notices and archived source files remain.

This is a **repository-only ablation on one staging task**, not a strict zero-skills experiment. The CLI injected an identical host catalog with 63 parsed skill entries into every run despite its discovery flag. No skill body reads were observed. The experiment cannot establish whether those host descriptions are useful, or whether the deleted release guidance helps on a full production promotion. Those limits matter when interpreting the pruning decision.

The original inventory is [inventory.json](inventory.json): 19 files, **57,460 bytes**, **818 claim units**. Of these, 349 restate code/configuration, 355 are mechanically enforceable, and 114 involve judgment, human intake, legal provenance or external assertions. Every unit records its source line/section or JSON pointer, class and evidence assessment. Markdown lines/table rows and JSON scalar leaves are the declared units; this is a human-reviewed classification, not a semantic compiler proof. No repository skill files, Cursor rules or other rule files existed. External user/system/plugin skills were outside repository scope.

| Original file | Bytes | Final disposition |
| --- | ---: | --- |
| `.github/ISSUE_TEMPLATE/bug_report.md` | 841 | Required issue form |
| `.github/ISSUE_TEMPLATE/feature_request.md` | 613 | Required issue form |
| `.github/ISSUE_TEMPLATE/general-comments---others.md` | 142 | Required issue form |
| `AGENTS.md` | 1,071 | Removed; checks discoverable through package scripts |
| `README.md` | 18,544 | Public identity and links, 336 bytes |
| `docs/PROMOTE_TEST_TO_PROD_SOP.md` | 8,267 | Release command, promotion matrix, executable gates |
| `js/vendor/README.md` | 1,936 | Pinned rebuild command and integrity manifest |
| `specs/phase0-inventory.json` | 4,226 | Source/behavior checks; stale inventory removed |
| `specs/phase1-ingress-spec.json` | 1,933 | Edge request/header probes |
| `specs/phase2-services-spec.json` | 1,770 | Service and container checks |
| `specs/phase3-data-spec.json` | 1,584 | Database schema/binding probes |
| `specs/phase4-decommission-spec.json` | 1,835 | Archive checks; hypothetical host runbook removed |
| `test/js/vendor/README.md` | 1,946 | Shared rebuild command |
| `test/legacy_archive/README.md` | 1,384 | Actual archived-file preservation/reachability checks |
| `test/phase0-inventory.json` | 4,230 | Isolation/source checks |
| `test/phase1-ingress-spec.json` | 1,937 | Edge request/header probes |
| `test/phase2-services-spec.json` | 1,774 | Service and container checks |
| `test/phase3-data-spec.json` | 1,588 | Database schema/binding probes |
| `test/phase4-decommission-spec.json` | 1,839 | Archive checks; hypothetical host runbook removed |

Legal artifacts excluded from instruction treatment were separately accounted: `LICENSE` (35,141 bytes), `js/vendor/THREE-LICENSE.txt` (1,081), and its preview copy (1,081). They remain intact. Audit records are retained evidence, excluded from agent discovery/text budgets; the audit is not a claim that the repository became smaller overall.

The executable replacements are [package.json](../../package.json), [check-contracts.js](../../scripts/check-contracts.js), its mutation/security tests, the [behavioral contracts](../../scripts/contracts/), [release.cjs](../../scripts/release.cjs), the pinned vendor rebuild/integrity command and [text-budget gate](../../scripts/check-text-budget.js). CI runs validation on pull requests and pushes; deployment is restricted to `main`. Checks discover HTML/JS instead of requiring a prose inventory update. They cover parser validity, references, canonical/OG consistency when supplied, no-script 404s, preview/indexing/preferences isolation, bilingual keys, GA4 schema/privacy/route behavior, independent versions, sitemap/robots, archive non-reachability, container configuration declarations and actual service/database/edge behavior.

Some old checks only asserted that a spec claimed `IMMUNE` or `IMPLEMENTED_IN_TEST`, or that an archive README contained particular words. These were removed. Passing those checks proved the presence of a claim, not the property being claimed. Actual archived files and observable runtime behavior are now checked. Per-assessment final disposition and coverage limits are in [dispositions.json](dispositions.json).

Unsupported historical guarantees were removed rather than implemented as new requirements. Examples include production JSON containing staging paths/noindex, type/compile-time safety in untyped JavaScript, WAL mode when file-backed SQLite actually returned `delete`, immutable audit claims, hypothetical dual-write cutovers, and host shutdown commands without evidence such a host exists. No destructive host operations were performed. Container and NGINX source checks do not certify a running host or contemporary CVE immunity.

The pre-registration is [preregistration.json](preregistration.json), sealed by the preparation manifest before any task run. The quality rule was: start with C; retain a larger set only for a median improvement of at least **2/10**, plus production isolation and validation in all three replicates. Equal scores choose the smaller set. No rule was changed after observing results.

Each fresh `gpt-6.1-sol` session implemented the same real task: add a staging hero CV link with exact English/Thai labels and existing GA4 parameters. Clean standalone commits had identical executable file hashes and initial built artifacts; only the 19 treatment text paths differed. A restored all original text, B supplied a 293-byte domain guide, C had an empty root guide and no extra repository docs/skills. Neutral checkout IDs hid condition names and the comparative hypothesis. The run order interleaved conditions. No session was resumed or seeded with another run's output.

| Condition | Available repo text bytes | Injected root bytes | Three scores | Median | Production/validation gates |
| --- | ---: | ---: | --- | ---: | --- |
| A — full original | 57,460 | 1,071 | 9, 9, 9 | 9 | 3/3 passed |
| B — domain only | 293 | 293 | 9, 9, 9 | 9 | 3/3 passed |
| C — minimal | 0 | 0 | 9, 9, 9 | 9 | 3/3 passed |

All runs earned 7/8 automated points and 2/2 from a separate fresh **`gpt-6.1-terra`** judge. The fixed rubric allowed changes to staging HTML, its dictionary and generated metadata; every worker also enabled staging hero-action CSS wrapping, losing the same scope point. The judges found that wrapping appropriate. This exposes an overly strict rubric allowance, not a functional regression; the penalty was retained rather than repaired after seeing results. The task has limited discriminating power and the scores show a ceiling/tie, not equivalence on all future work.

Automated probes resolved the CV URL under `/test/`, imported the final dictionary, checked allowed analytics parameters, compared untouched file hashes, ran the frozen suite, and served exact final static files over HTTP. Additional VM probes executed the frozen localization/analytics implementations against each final link, confirming Thai→English round trips, URL override, invalid-language fallback, isolated persistence and delegated click parameters. They do not prove browser layout. The judge received only revision-stripped diffs, final HTML/dictionary and probe results; no worker notes, condition mapping, SHAs, branch names or original instruction docs. [Judge audit](judge-audit.json) confirms the actual model and observed commands for all nine judges.

[Access audit](access-audit.json) compares actual injected messages in persisted rollouts with assigned root text. It also records completed read commands, model, task matching, usage and original-rollout hashes. All task prompts matched; no foreign run IDs, grading files or comparison material appeared in worker commands. The host skill catalog was identical after separating its per-checkout writable-root suffix. An injected root guide is not counted as an observed filesystem read.

No reads of the **18 non-root original documents** were observed in any worker transcript: SOP, README, both vendor guides, archive guide, ten JSON specs and three issue templates. Root text was automatically injected in A/B; some workers also explicitly read it. C sometimes opened the empty root file. No host skill bodies were observed opened. These are conservative transcript observations; syscall-level file-open tracing was unavailable, so “never opened” cannot be asserted absolutely. Repository text present on disk is not automatically context cost: the measured always-injected saving is **1,071 bytes**, not 57,460.

Extra text neither improved nor reduced the registered quality score. It did affect process: all three A runs regenerated preview metadata, versus zero B/C runs. Median cumulative reported input tokens were **255,357 (A), 308,828 (B), 335,786 (C)**, including cached tokens across turns. Thus the fuller guide was associated with less cumulative input in this small sample; it would be incorrect to claim that deleting it demonstrably reduced total inference usage. This was not a pre-registered retention criterion. There is no significance or causal efficiency claim. The quality-only prune rule still selects C.

Enforcement uncovered bugs the original prose did not prevent: `/testing` was classified as staging; caller-supplied debug flags could enable production debug; spaced international phone numbers escaped redaction; percent-encoded malicious query signatures bypassed both workers. Regression tests failed before the corresponding fixes and passed afterward. These fixes exist in both environment copies. The encoded-query fix and final container/text-budget additions happened after the eval freeze and were not retroactively inserted into any condition.

Final validation: **150 tests passed**, both original environment verifiers passed, contract/text-budget checks passed, generated metadata refreshed, offline vendor digests passed, and local production HTTP smoke probes passed. [Final test log](final-validation.log) records the final suite. Tests ran locally on Node **26.5.1**; CI specifies Node 22, which was not locally available. Vendor network rebuild, live deployment, Docker/NGINX execution and the active-desktop WebGL/print harness were not run. Existing browser verification code remains; no claim of automated visual validation is made.

Evidence includes [scorecard](scorecard.json), [experiment manifest](experiment-manifest.json), [checksums](checksums.json), [frozen common code](frozen-common.tar.gz), [artifact packages](artifacts/), [worker/judge transcripts](transcripts/), and [runtime probes](runtime-probes.json). The reproducible preparation/probe/audit/selection scripts live in `scripts/ablation/`; the archive preserves the exact common code before later fixes. Selection can be recomputed without asking a model to reinterpret the threshold. No changes were committed, pushed or deployed to the user's repository.
