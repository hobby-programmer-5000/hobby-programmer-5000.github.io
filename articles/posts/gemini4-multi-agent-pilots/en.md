# When Multi-Agent Workflows Actually Pay Off: 4 Gemini 4 Pilots, an n=3 Reversal, and 3 Production Transfers

Adding more agents sounds like a safe way to raise code quality, until you measure wall-clock time and exact API bills. A rigid three-tier hierarchy can drift across handoffs and cost 5× more, and a single lucky `n=1` benchmark can convince you to adopt an audit layer that loses under `n=3` repetition.

Between December 3 and December 7, 2026, I ran **four controlled pilots (`vmodel-bench`, `N31`, `H02`, `C16`)** using the live Google Gemini 4 Interactions API (`google-genai 3.3.0–3.7.0`, Standard Paid Tier, exact `Decimal` accounting) alongside local multi-agent workflows, then transferred the surviving patterns to **three real production targets**: [OpenAnato](https://hobby-programmer-5000.github.io/open-anato/), [Three.js Physics Studio](https://hobby-programmer-5000.github.io/threejs-physics-studio/), and a 3D Blender Cycles video benchmark (`Glass Keyboard`). I then expanded `Tier XL` (restored 4-Phase `T3`), `N31-v2`, and `H02-B5` to full `n=3` variance runs, completed `Glass Keyboard v4` on an RTX 4090 with direct multimodal audio listening and rollback depth (`L1/L2/L3`), and finished a `$0.00`-API `96 spp` optical and framing polish pass (**`v4.1`**) verified across all 28 seconds. This post keeps the inconvenient numbers in, including where `n=3` overturned an `n=1` claim, where splitting builders hurt on a tightly-coupled exchange, and where an isolated Judge rejected 7 autonomous 3D iterations in a row.

## 1. Baseline Sweep: V-Model, Swarm, and Clean-Room Dual-Gate (`vmodel-bench`, n=1)

The first benchmark compared six architectures across four difficulty tiers (Tier S → M → L → XL) at matched `thinking_level="medium"`: single `gemini-4-hydrogen` (`B1b`), single `gemini-4-carbon` (`B1a`), flat orchestrator (`B2`), peer swarm (`B3`), full 3-tier V-Model (`T1`), and a hybrid workflow (`T2`, Clean-Room Dual-Gate) that builds fast in one `Hydrogen` session and audits cold in a context-isolated, read-only `Carbon` Judge session.

| Tier / Track | Single Hydrogen (`B1b`) | Single Carbon (`B1a`) | Hardened Swarm (`B3-v2`) | 3-Tier V-Model (`T1`) | Hybrid Clean-Room (`T2`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Tier S** (1 mod) | $0.0924 · 78s · 100% | $0.3246 · 561s · 100% | — | $2.1234 · 1,080s · 100% | *(Skip — use `B1b`)* |
| **Tier M** (4 mod, n=1) | $0.1493 · 119s · 75% | $0.9351 · 783s · 100% | $1.2870 · 754s · 100% | — | $0.2534 · 231s · 100% |
| **Tier L** (8 comp, n=1) | $0.2042 · 172s · 100% | $1.4028 · 919s · 100% | $1.3097\* · 951s · 100% | $4.7415 · 3,558s · 100% | $0.5488 · 364s · 100% |
| **Tier XL Track A** (10 subsys, 19-test cross-audit) | $0.5721 · 410s · 12/19 | Aborted (`t1` cap) | $4.0502 · 2,761s · 16/19 | — | **$2.0940 · 1,325s · 16/19** |
| **Tier XL Track B** (5-item L2 revision, 18 official) | $0.3154 · 197s · 14/18 | — | $2.7739 · 1,304s · 15/18 | — | **$0.8553 · 505s · 17/18** |

*\*Tier L `B3` was v1 (before adding post-integration Carbon review).*

On **Tier XL** (a 10-subsystem exchange, clearing, and WAL engine), architecture choice dominated outcomes. Letting `Carbon` edit files directly inside a 100K–127K shared swarm context (`B3-v2`) drove combined Track A+B spend to $6.8241 (4,064s). Keeping `Carbon` strictly read-only in a fresh session and delegating edits back to `Hydrogen` (`T2`) cut cumulative cost by **56.8% ($2.9493)** and runtime by **2.22× (1,829s)** while hitting the highest score (**17/18 = 94.4%**).

## 2. The n=3 Reversal: Why T2 Lost Its Edge on Tier M and Tier L

An `n=1` table makes it tempting to enable `T2` starting at 4 modules (`Tier M`). To check variance, I re-ran `Tier M` (4-module DAG scheduler) and `Tier L` (8-component double-entry ledger + HMAC audit) for **3 full Track A+B repetitions per cell (`std_n3`, 12 cells, $8.7833 total spend)**. The `n=3` averages overturned the `n=1` takeaway:

| Tier | Architecture | Track A Pass (`100%` runs) | Track B Pass (`100%` runs) | Total Wall-Clock (A+B) | Total Cost (A+B) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Tier M** (4 mod) | **`B1b`** (`Single Hydrogen`) | **100.0 ± 0.0%** (3/3) | **100.0 ± 0.0%** (3/3) | **187.8 ± 17.5s** | **$0.2820 ± 0.0175** |
| **Tier M** (4 mod) | **`T2`** (`Hybrid Clean-Room`) | 83.3 ± 14.4% (1/3) | 81.0 ± 16.5% (1/3) | 663.4 ± 65.5s | $1.1055 ± 0.0806 |
| **Tier L** (8 comp) | **`B1b`** (`Single Hydrogen`) | 91.7 ± 14.4% (2/3) | 94.4 ± 9.6% (2/3) | **288.2 ± 12.2s** | **$0.4011 ± 0.0015** |
| **Tier L** (8 comp) | **`T2`** (`Hybrid Clean-Room`) | 91.7 ± 14.4% (2/3) | 94.4 ± 9.6% (2/3) | 644.3 ± 109.3s | $1.1392 ± 0.2222 |

Running the hidden tests directly on the failed workspaces pinpointed why:

- **One True Catch & Rescue:** On `Tier L T2 r2` Track A, the initial draft failed hidden checks; the Clean-Room `Carbon` Judge caught 2 defects (`REJECT`), and the second pass finished `4/4` and `6/6` (100%).
- **Three False-Pass Runs:** On both `Tier M T2 r2` and `r3`, `Hydrogen` wrote `StateStore.load` and `load_dlq` as instance methods instead of `@staticmethod`/`@classmethod`, triggering `TypeError` when called as `StateStore.load(state_file)`. Because self-tests passed via an instance, `Carbon` Judge issued `PASS` twice in a row. On `Tier L T2 r1`, `verify_audit_chain()` returned `True` on a tampered chain (the exact same bug hit by `Tier L B1b r1`), and static code reading missed it.
- **One False Reject:** On `Tier M T2 r1` Track B, an already `7/7` passing workspace was rejected by the Judge, adding an extra rework pass ($0.8814 for Track B alone).

The lesson is blunt: **on 4–8 module apps (`Tier M` and `Tier L`), a static code-reading `T2` Judge costs 2.8×–3.9× more and runs 2.2×–3.5× slower without beating `B1b` on pass rate.** Clean-Room auditing earns its keep at **`Tier XL` (10+ subsystems / dense cross-module invariants)** or when the Judge executes adversarial/tamper probes instead of relying on code inspection alone.

### 2-1. Testing the Restored 4-Phase V-Model (`T3`) at `n=3` on `Tier XL`

What happens on `Tier XL` when you restore the full **4-Phase Hierarchical V-Model (`T3`: Phase 1 `Carbon` Top-Down Blueprint lock → Phase 2a `Hydrogen` Atomic Components → Phase 2b `Neon` Module / Subsystem Assembly → Phase 3 Clean-Room `Carbon` Judge with executable probes and Rollback Depth)** instead of keeping implementation inside one builder session (`T2`)? I ran `T3` across `n=3` full Track A+B repetitions on the Standard Paid Tier:

| Architecture (`Tier XL`, Standard) | Track A Pass | Track B Pass | Total Wall-Clock (A+B) | Total Cost (A+B) | Collab Tax (Tokens / Cost) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`T2`** (Unified Builder + Isolated Judge, n=1) | **84.2%** (16/19) | **94.4%** (17/18) | **1,829s** | **$2.9493** | 10.4% (Track A tokens) |
| **`T3`** (4-Phase Role Split, **n=3**) | 78.4 ± 3.4% (13–14/17) | 81.5 ± 6.4% (14–16/18) | 3,727 ± 427s | $7.6561 ± 0.9311 | 44.8%·39.3% / 65.3%·63.7% |

It was a clear loss. On a tightly-coupled shared-state codebase (`exchange_core`), splitting implementation across three separate model sessions (`Carbon` → `Hydrogen` → `Neon`) cost **2.60× more ($7.66 vs. $2.95)**, took **2.04× longer**, and finished lower on hidden pass rates (`78.4%` Track A, `81.5%` Track B), with `44.8%` of billed tokens (`65%` of API spend) absorbed by blueprint and cross-session handoff overhead. **On tightly-coupled single-repo code, keep implementation in one builder session and put the multi-agent budget into an isolated Judge with executable probes (`T2`).** Multi-role splits win only when module boundaries are physically decoupled, as Sections 3 and 5 confirm.

## 3. Three Targeted Parallelization Pilots (`N31`, `H02`, `C16`)

Beyond single-session builds, three targeted mini-pilots tested where parallel specialization actually beats a single strong pass:

| Pilot | Task & Scale | Verified Architecture | Live Outcome |
| :--- | :--- | :--- | :--- |
| **#1 `N31-v2`** *(n=3)* | 30-file Python monorepo (`commerce_core`) v1→v2 refactor | `Neon(medium)` contract-only architect + SHA-256 read-only lock + 1-worker canary cache warm-up + parallel `Hydrogen` workers | **3/3 runs passed 22/22 (100%) hidden tests, 10/10 contract tests, 0 lock tampering.** Mean **$0.9696 ± 0.0752 · 317.2 ± 38.5s · 77.0 ± 2.0% cache** vs. `Single-Neon(high)` ($1.1595 · 453.3s · 22/22): **-16.4% cost and 1.44× faster** (`r0 $1.0172`, `r1 $1.0085`, `r2 $0.8829`). Using `Neon(xhigh)` in Phase 1 (`N31-v1`) inverted ROI to $2.0209. |
| **#3 `H02-B5`** *(n=3)* | 48K-session SaaS DW snapshot (3 planted anomalies + 2 SQL traps) | Batched `Hydrogen-B5` (5 slices/worker × 6 workers + 1 synthesis) + rewritten-SQL SHA-256 checksum gate | **3/3 GATE PASS (3/3 recall, 0 FP).** Mean **$0.2937 ± 0.0263 · 65.4 ± 4.0s**, warm-run cache **53.3%** (`r2 53.12%`, `r3 53.40%`). Compared to stateless 30-way (`$0.6567 · 72.4s · 3.09%` cache), batching cut cost **-55.3%** and lifted cache **17.2×**, while the checksum caught 1–2 silent SQL mismatches per run. |
| **#2 `C16`** | 4-module C++17 telemetry parser (1,181 LOC) → Rust (2,497 LOC) | Native `g++` golden oracle + SHA-256 FFI lock + 4 parallel module workers + read-only `@verifier` | **42/42 (100%) debug & `--release` bit-exact parity, 0 domain `unsafe`**, completed in Antigravity at **$0** extra API spend. |

Three operational guardrails stood out in live telemetry:

1. **Never put `xhigh` on a contract-only architect.** In `N31-v1`, Phase 1 `Neon(xhigh)` burned 40.1% of total cost ($0.8098) and 76.3% of runtime (372.7s). Dropping Phase 1 to `Neon(medium)` cut architect spend by **60.4%** and held a reproducible Pareto win across `n=3` (`-16.4%` cost, `1.44×` speedup, `3/3` 22/22 pass).
2. **Implicit prefix caching depends on stateful chaining, canary warm-up, and batching.** `N31-v2` finished turn 0 of one canary worker before releasing sibling workers via `previous_interaction_id`, averaging **77.0%** cache across `n=3`. Firing 30 stateless parallel calls in `H02` hit only **3.09%** cache, whereas batching 5 slices per worker (`H02-B5`) lifted warm-run cache **17.2× to 53.3%** and cut total spend more than in half to **$0.2937**.
3. **`service_tier="flex"` (50% off) requires long backoff or off-peak scheduling.** Running `vmodel-bench` on Flex during peak traffic (20:00 KST) hit 6 consecutive `HTTP 503` evictions within 62 seconds. Flex needs 900s+ timeouts, multi-minute backoff (or off-peak runs), and must never be mixed with Standard runs in wall-clock comparisons.

## 4. Production Web App Transfers: `OpenAnato` and `threejs-physics-studio` ($0 Extra API)

To test whether these patterns held outside synthetic benchmarks, I applied the `clean-room-dual-gate` v2 workflow at `$0` extra API spend across two live 3D WebGL web apps.

### 4-1. OpenAnato: 2,413-Line Monolith Split + CI Gate + 63.8% Faster Cold Load

1. **Pre-Refactor Golden Snapshot (`H02` lesson):** Before touching `AnatomicalRigBuilder.ts` (2,413 lines), I locked a zero-dependency `npm test` suite checking numerical rig output within `< 1e-6` tolerance.
2. **Contract Lock + Parallel Module Split (`N31-v2` & `C16` lesson):** Freezing shared types under `src/engine/rig/` let four parallel workers extract kinematics, skinning, bone specs, and classification cleanly. `AnatomicalRigBuilder.ts` dropped from **2,413 lines to a 41-line facade plus 5 pure modules**, passing `26/26` tests on the first integration pass.
3. **CI Gate & Chrome CDP Load Profiling:** Adding `npm test` (9 suites, **30/30 passing**) to `.github/workflows/deploy-pages.yml` and profiling with Chrome CDP showed that the 2.33MB single IIFE bundle (required for offline `file:///` support) accounted for only 3–5% of load time. The real bottlenecks were synchronous BVH construction on `male.glb` (2.25M triangles, 62.7% of cold load), serial Pose Studio clip fetches, and production shader validation stalls. Deferring BVH across idle slices, parallelizing clip fetches, and scoping `checkShaderErrors` to dev cut **HTTP cold load by -63.8% (`10,757ms → 3,897ms`)**, **steady-state load by -46.7% (`9,160ms → 4,882ms`)**, **offline `file:///` load by -46.2% (`9,549ms → 5,141ms`)**, and **Pose Studio first switch by -38.8% (`5,611ms → 3,432ms`)** with zero console errors.

### 4-2. Three.js Physics Studio: Dual-Track Clean-Room Audit & 13/13 Fixes (`L2 PASS`)

On the 7,959-line single-file [Three.js Physics Studio](https://hobby-programmer-5000.github.io/threejs-physics-studio/), I ran Step 2 read-only Dual-Track Auditing (Track 1: Engine/WebGL/GPU leaks; Track 2: UI/State/5-locale i18n) plus live browser QA across **1440×900 and 1180×760 × 5 languages × 3 modes**:

- **13 Substantive Defects Caught (6 HIGH, 7 MEDIUM):** Missing `.dispose()` calls in `SolarSystemSim`, `InteriorEditorSim`, and `FluidWaveSim` splash rings (`D1–D3`, leaking `63–428` materials/min during rain), lost HDR IBL after `webglcontextrestored` (`D12`), live-reproduced Spanish (`ES`) 2-line header tab wrap (`D4`), hidden Tone Mapping selector at `1180×760` (`D5`), frozen Mode 3 HUD stats on revisit (`D6`), missing `y=0` planar reflection clipping (`D7`), BokehPass ocean depth omission (`D8`), and rotated AABB collision, Undo, and i18n bugs (`D9–D13`).
- **Result:** A single coherent fix pass (`index.html`, 8,253 lines) passed a brand-new context-isolated Clean-Room L1 re-audit (**0 blocking defects**) and post-fix live browser QA (`0` console/page/HTTP errors across `50` requests, `0` panel overlaps, single-line `30px` ES tabs), earning **`L2 PASS`**.

## 5. Multimodal 3D Stress Test: `Glass Keyboard` (`v1→v3`, 4-Phase Audio `v4`, and `$0`-API Polish `v4.1`)

Beyond codebases, I tested both `T2` and the restored 4-Phase V-Model on a multimodal 3D Blender Cycles vertical video benchmark: reproducing `@MrTacticalX`'s "Glass Keyboard" (originally built with Claude Fable 5.2 + 3× Opus 5.5 in **7h 02m for $139.87** on an RTX 4090):

| Version | Architecture & Key Changes | Measured Spend (API / GPU) | Outcome & Lesson |
| :--- | :--- | :---: | :--- |
| **v1** *(Pilot)* | `Hydrogen + Carbon` · `16 spp` + synthetic SFX + monochrome teal *(reply prompt omitted at Turn 0)* | **$7.5590** (`111` calls, `92.11%` cache) | Passed L1, **rejected at human L2 (`L2 REJECT`)** for coarse geometry, synthetic audio, flat color, stiff framing, and soft renders |
| **v2** *(L2 Rev)* | `Neon + Carbon` · 75% CNC glass CAD + 133 real Freesound CC0 Foley events + `Beauty Flow` + Checkpoint 1 | **$12.1183** (`46` calls, halted at `$12` cap, `57.75%` cache) | Audio (`-16.45 LUFS` / `-2.43 dBTP`) approved. After `40 spp` render (`10h 44m`), **1:1 native pixel crops** exposed 5 sharpness flaws (`f/2.2–2.6` DoF, dispersion `0.04` noise, bright HDRI wash) |
| **v2.1** *(Optics)* | Dispersion OFF + `f/6.3–10.0` + dark obsidian studio + hard-cut motion blur OFF + local `.ps1` `64 spp` | **$0.00** *(overnight AGY quota: `0`)* | Laptop RTX 2070 Max-Q `14h 47m` (`12/12` chunks, `0/1,680` glitches). Encoded MP4 1:1 edge sharpness jumped up to **3.12×** (`p95=112.16` matching `@MrTacticalX` `111.26`), **`L2 PASS`** |
| **v3** *(Clean 4090)* | **0% copied code** · verbatim 2-image `@MrTacticalX` prompt + 10 ref frames · external orchestrator + `edit_file` + 15-frame sizzle pre-flight | **API $7.7159** (`84` calls, **`84.75%`** cache) + **GPU $2.86** = **$10.58 all-in** | **2h 14m total active** (`64 spp` 1,680f render `64.3m`). Iter 1–3 zero-human (`$6.08`) caught by `Carbon` L1 `REJECT`; 1× L2 feedback → Iter 4–5 **`L1 PASS (9/8/9/9/9)`**, **`L2 PASS`**. Post-hoc ear audit exposed an audio blind spot: 5 screws collided at `t=5.80s` while spectrogram-only auditing gave `9/10` |
| **v4** *(4-Phase Audio)* | Restored 4-Phase (`Carbon` 7-track audio audition Blueprint → `Hydrogen` atomic → `Neon` assembly → direct `type="audio"` ear-listening `Carbon` L1 Judge + Rollback Depth `L1/L2/L3`) | **Autonomous Iter 1–7: API $28.5446** (`215` calls, `72.76%` cache) + **RunPod GPU $5.70** *(`101.8m` 64 spp render = $1.53; Phase 4 L2 polish $0 API)* | `Carbon` listened to 7 tracks and chose `Minimal_Techno_Beats_671819.mp3`. Autonomously drove **temporal sizzle `-84.6%` (`sizzle_d2` `17.18→2.65`, `9/10`)**, **direct-listening audio `9/10`** (`105` real CC0 hits, `0` collisions, `-16.2 LUFS`/`-2.4 dBTP`), and **CAD `9/10`**. Rollback Depth shifted cleanly from `L3` (Iter 2–4) to `L1` (Iter 5–7), yet AgX look-dev plateaued at `6/10` → Phase 4 L2 visual polish completed the `1,680`-frame `64 spp` render (`58.5 MB · 16.45 Mbps BT.709 · 0/1,680 glitches`, **`L2 PASS`**) |
| **v4.1** *(`$0` API `96 spp`)* | Full 28s `1 fps` diagnostic polish on `v4` (hard cuts at `f=285`/`1162`, macro motion blur OFF, `shutter 0.14`, optical glass `IOR 1.475/roughness 0.008`, deep obsidian desk, balanced AgX backlight, `96 spp` · `CRF 13`) | **API $0.00** *(subscription quota)* + **RunPod GPU $2.54** *(preview + `96 spp` 1,680f `134m 11s` + `CRF 13`; `$2.78` credit left)* | Improved encoded-MP4 sharpness on **28/28 seconds (100%)** (`mean lap_p95` `19.22→24.92`, `+29.7%`; former whip-pan at `t=19.5s` jumped **`5.03×`** `8.0→40.2`; Shot 4 landing **`2.00×`** `5.4→10.8`). `sizzle_d2 = 2.553`, `safe_margin_pass = true` (top-left contrast `5.26`, `0` overlap), `0/1,680` glitches, `-16.2 LUFS`/`-2.5 dBTP`, **`L2 PASS`** |

Running `clean_eval_v3` from a blank workspace on matched **RTX 4090** hardware (RunPod, Blender `5.3.0` OptiX) removed the confounders from the exploratory `v1→v2.1` runs (`$19.6774` cumulative API):

- **Cost (`v3`):** **`$7.7159`** in Gemini 4 API spend (**`18.13×` cheaper** than `$139.87`), or **`$10.58` all-in** including `$2.86` of active RunPod RTX 4090 rental (**`13.23×` cheaper**).
- **Speed (`v3`):** **`2h 14m`** (`134.4m`) total active wall-clock time versus `7h 02m` (`422m`), a **`3.14×` speedup**. Moving the 1,680-frame `64 spp` render from a laptop RTX 2070 Max-Q (`14h 47m`) to a RunPod RTX 4090 (`NVIDIA_DRIVER_CAPABILITIES=all` for OptiX) cut GPU render time **`13.8×`** down to **`64.3 minutes`**.

`clean_eval_v4` directly targeted the audio blind spot uncovered after `v3` (where inspecting only `spectrogram.png` and `audio_report.json` awarded `9/10` despite a 5-screw pileup at `t=5.80s` and `340ms` glass tails smearing `83ms` keycap hits) by attaching raw MP3 stems via the Interactions API (`type="audio"`, about `32` tokens/sec). Seven autonomous iterations revealed two clear operational lessons:

1. **Direct ear listening and Rollback Depth (`L1/L2/L3`) work in multimodal pipelines.** Phase 1 `Carbon` auditioned 7 tracks and picked a clean `120 BPM` minimal techno groove (`Minimal_Techno_Beats_671819.mp3`) over stock synth loops. Phase 3 `Carbon` listened directly to both `master_mix.mp3` and `sfx_only.mp3`, driving zero-collision Foley (`105` distinct slices, `0` pileups, `-16.2 LUFS / -2.4 dBTP`) to **`9/10`** (`7→6→8→9/10`). Once the blueprint stabilized by Iter 4, Rollback Depth automatically narrowed from `L3` (blueprint) to `L1` (code only), skipping Phase 1 spend on Iter 5–7.
2. **Prevent multi-iteration context bloat and visual QA asymmetry on builders.** By Iter 5–6, persistent Phase 2 sessions grew to `153K` (`Hydrogen`) and `240K` (`Neon`) tokens, and neither worker received the Judge's `checkpoint1_corners.png` watermark crops. Fixing Shots 3–7 began regressing Shots 1–2. Triggering a **Phase 4 Fresh-Context Reset (`RESET_PHASE2_CONTEXT=1`)** plus attaching `checkpoint1_corners.png` in Iter 7 cut Turn-0 input tokens **14.7× (`153.4K → 10.4K`)** and reached the lowest sizzle yet (`sizzle_d2 = 2.65`). Even then, fine Cycles AgX look-dev (glossy floor glare, watermark contrast, backlit diffuser balance) hit an autonomous `6/10` ceiling. Because `Carbon` refused every false `PASS` and escalated cleanly to Phase 4 L2, roughly 10 lines of `$0` API L2 visual polish resolved all 9 hero shots and watermark corners cleanly, completing the full `1,680`-frame `64 spp` render in `101.8m` (`58.5 MB · 16.45 Mbps BT.709`, `0/1,680` glitches, `-16.2 LUFS / -2.4 dBTP`) for `L2 PASS`.

Inspecting `v4` frame-by-frame at `1 fps` across all 28 seconds isolated six remaining mid-frame sharpness dips: a `0.4s` whip-pan smear in Shot 7 (`t=19.5s`, `lap_p95=8.0`), empty-wall motion blur in Shot 2, a fast downward blur at Shot 4 landing (`t=9.5s`, `5.4`), white AgX overexposure in Shots 8–9 (`mean_luma=141–151`), pale desk glare with falling keycaps nearing the top-left watermark at `t=14.5s/18.5s`, and residual `64 spp` refractive softness. Fixing all six at **`$0.00` Gemini API** (subscription quota only) and re-rendering on remaining RunPod RTX 4090 credit (**`$2.54`**, `134m 11s`, `96 spp`, `CRF 13` BT.709 at `19.25 Mbps` / `65.1 MB`) produced **`v4.1`**. Independent host verification on the encoded MP4 confirmed sharpness gains on **all 28 out of 28 seconds (`100%`)**: mean `lap_p95` climbed **`+29.7%` (`19.22 → 24.92`)**, the worst-second floor rose **`+43.7%` (`5.36 → 7.70`)**, `t=19.5s` jumped **`5.03×` (`8.0 → 40.2`)**, Shot 4 landing doubled **`2.00×` (`5.4 → 10.8`)**, and Shot 2 screw macros gained `+43%–54%`. Temporal sizzle dropped further to `sizzle_d2 = 2.553`, `safe_margin_pass` turned `true` (top-left contrast `5.26`, `0` overlap), glitches stayed `0/1,680`, and the reused `v4` master mix measured `-16.2 LUFS / -2.5 dBTP` under independent EBU R128 verification.

![Glass Keyboard v4.1 final video (1080×1350, 60 fps, 96 spp, BT.709)](assets/glass_keyboard_v4_1_web.mp4 "Glass Keyboard v4.1 final — 96 spp RTX 4090 OptiX render with 48 kHz real-Foley mix (-16.2 LUFS / -2.5 dBTP; web-streaming CRF 21 faststart encode from the CRF 13 19.25 Mbps master)")

![Glass Keyboard v4.1 12-frame contact sheet](assets/glass_keyboard_v4_1_contact_sheet.jpg "Glass Keyboard v4.1 12-frame contact sheet — deep obsidian desk reflection, S0/S2 macro screws, cascading switches and crystal keycaps, KRYST-75 | OPTIC badge and faceted knob, and balanced AgX backlight finale")

![Glass Keyboard v4.1 native 1:1 encoded MP4 pixel crops](assets/glass_keyboard_v4_1_1to1_crops.jpg "Nine native 1:1 pixel crops (480×480) extracted directly from the encoded glass_keyboard_v4_1_final.mp4 — verifying former v4 trouble spots (t=3.5s/5.5s screws, t=9.5s switch landing, t=14.5s/18.5s top-left watermark clearance, t=19.5s 5.03× sharpness recovery, and t=21.5s AgX saturation)")

Four operational guardrails now govern all 3D and multimodal pipelines:

1. **Never run 90s+ local renders inside a live multi-turn LLM API session:** Running 70–249s Blender renders inside `v2` `Neon`'s 250K-token context tripped Gemini's 2–3 minute implicit prefix cache TTL (`57.75%` cache, about `$5.50` wasted). Splitting heavy Blender and FFmpeg execution into an external orchestrator kept cache hits at `72.8%–84.8%` in `v3` and `v4`.
2. **Pair `1:1` pixel crops, 15-frame temporal sizzle pre-flights, and Judge-Worker QA image parity:** Setting `filter_width=1.5–1.65` and `use_animated_seed=False`, then rendering 15 consecutive full-res `64 spp` frames cut `sizzle_d2` by `-40%` in `v3` and **`-84.6%` (`17.18→2.65`)** in `v4`. Give workers every QA image the Judge inspects (including corner crops), and reset bloated `150K+` Phase 2 sessions if consecutive iterations start oscillating.
3. **Audit audio by ear (`type="audio"`), never from spectrograms alone:** Attaching a 28-second MP3 costs only about 900 tokens (`<$0.004` on `Carbon`) and catches timestamp pileups, smeared tails, ducking pumps, and BGM mood mismatches directly.
4. **Isolate multi-hour GPU jobs from chat sessions, and offload to cloud GPUs when local hardware bottlenecks:** Hand long renders to resumable scripts (`.ps1`/`.sh`) or an on-demand RunPod RTX 4090 (`$0.89–$0.90/hr`), verify local SHA-256 checksums, and terminate the pod immediately after download.

## 6. Practical Routing Table and Open Limitations

Distilled into five rules now baked into my global `clean-room-dual-gate` v3.1 skill:

- **1–8 module standard apps (`Tier S/M/L`):** Single fast session (`B1b`) + strong deterministic local tests (`n=3` showed equal or better pass rate at 2.8×–3.9× lower cost).
- **Tightly-coupled 10+ subsystem codebases (`Tier XL`):** Keep implementation in one builder session + isolated Clean-Room Judge with **executable counterexample/tamper probes** (`T2`, `$2.95`), rather than splitting builders across 3 model sessions (`T3`, `$7.66`, `44.8%` token tax). For UI/WebGL apps, add Dual-Track auditing and `1440×900`/`1180×760` live browser QA.
- **Modular monoliths or FFI migrations (`N31-v2`, `C16`, `OpenAnato`):** Pre-refactor golden snapshot + `medium` contract lock + canary-warmed parallel module workers + Clean-Room verifier (`N31-v2` `n=3`: `-16.4%` cost, `1.44×` faster, `3/3` 100%).
- **10–30+ independent data/SQL slices (`H02-B5`):** Batched fan-out (5 slices/worker) + dual-query SHA-256 checksum verification before synthesis (`n=3`: `$0.2937`, `17.2×` cache lift, `3/3` GATE PASS).
- **3D, video, and multimodal pipelines (`Glass Keyboard v3/v4/v4.1`):** Top-down audio-audition blueprint → atomic/assembly build → external `1:1` crops, 15-frame sizzle pre-flight (`64–96 spp`), and direct `type="audio"` isolated L1 Judge with Rollback Depth (`L1/L2/L3`) → Phase 4 L2 human gate, zero-API polish when warranted, and cloud GPU offload.

**Remaining limitations:** `Tier M`/`L` (`B1b` vs `T2`), `Tier XL` (`T3`), `N31-v2`, and `H02-B5` now all have `n=3` Standard Paid Tier variance measurements, while the `Tier XL` `T2`/`B1b`/`B3` baselines and `Glass Keyboard v3`/`v4` remain single-run (`n=1`) benchmarks. In `Glass Keyboard v4`, the autonomous loop reached `9/10` on audio, `9/10` on anti-sizzle (`sizzle_d2=2.65`), and `9/10` on CAD on its own, yet fine Cycles AgX look-dev (floor reflection glare and backlit diffuser balance) plateaued around `6/10` across 7 iterations and required Phase 4 L2 visual polish before final rendering; similarly, the published `v4.1` (`96 spp`) video is explicitly reported as a human-directed `$0.00`-API follow-up polish (`$2.54` RunPod GPU) rather than part of the zero-human API loop. Both the `OpenAnato` follow-up optimizations (including the WebGL2 demand-render, shadow-cache, and `0.6×` GTAO pass in commit `c3bcaa6`) and the `threejs-physics-studio` 13 fixes plus Phase 8 WebGL2 optimization (GPU water VTF/Gerstner offload and ArchViz PBR mesh batching in commit `9792a3c`) have passed verification and `L2 PASS`, and are now deployed to `main` on their respective public repositories.
