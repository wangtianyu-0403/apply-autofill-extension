# Real runtime root-cause audit

Date: 2026-08-02

## Scope

This audit covers the sampled Ant work-history and Phoenix project-history runtime paths. It does not treat aliases or confidence thresholds as causes because the failures occur after semantic matching or before a valid group exists.

## Confirmed root causes

### 1. Phoenix project title hierarchy was modeled incorrectly

The production page places the short `项目经历` title above sibling record containers. Each record container then owns one `.ux-standard-form .form`. The current implementation asks whether `element.closest('.ux-standard-form').textContent` contains the section title. That condition cannot be true on the sampled production hierarchy, so no project group is produced.

The resolver must start from a strict short-title node, walk to the nearest ancestor containing both that title and one or more `.ux-standard-form .form` records, and group fields within each nearest `.form`.

### 2. The project Fixture did not preserve the production hierarchy

`tests/fixtures/real-world/enterprise-2/project-group.html` placed the title inside `.ux-standard-form`. This made the incorrect implementation pass. The Fixture must be rebuilt from the supplied `project-group-add2.html` structure while preserving the title as a sibling of multiple independent `.ux-standard-form` records.

### 3. Scan-time data attributes do not survive React rerenders

The scanner assigns `data-apply-autofill-id`, and the filler later uses that attribute as its only lookup key. Controlled input/change events can replace an entire `.form-cell-inner` or `.form`; the replacement has no scan-time attribute. Later date fields therefore fail to resolve even when the semantic group and field still exist.

Filling needs a semantic locator containing profile, record kind, group hints, field role, label, placeholder and control kind. Every step must resolve the current group and field again, then verify uniqueness before interaction.

### 4. `HTMLElement.click()` is not equivalent to real component activation

The current adapters call `click()` directly. Real Ant and Phoenix controls may open on pointerdown or mousedown and may depend on focus and the complete pointer/mouse activation sequence. Tests that only attach a click listener cannot prove runtime compatibility.

Adapters need a bounded activation sequence using focus, pointerdown, mousedown, pointerup, mouseup and click with bubbling, cancellation and composition enabled.

### 5. Portal reuse and panel association were underspecified

Date overlays may be rendered under `body`, may already exist hidden, and may be reused rather than appended. Selecting the first or latest matching class can associate the wrong field when another panel exists. A correct association records pre-open nodes and visibility, then ranks newly visible or hidden-to-visible candidates by placeholder, transition, trigger geometry and required panel structure. Ambiguous candidates must fail.

### 6. Popup result aggregation hid actionable failures

The Popup reduced group filling to succeeded and `fill-failed` counts. `needs-date-day`, unsupported controls, skipped fields, missing controls, unopened panels and verification failures could disappear from the summary. Users could see zero failures without learning that a date was not filled.

The content script must return per-field results and sanitized date traces. The Popup must show the failed stage and category and allow export of the current trace without profile values, page HTML, cookies, tokens or existing form values.

## Required regression evidence

- A real-hierarchy Phoenix Fixture produces two isolated project groups while title, delete and add nodes are not fields.
- A controlled-field Harness replaces the entire record DOM after change and subsequent fields resolve without scan-time attributes.
- Activation tests ignore bare click-only behavior and open on pointerdown or mousedown.
- Hidden portal reuse and multiple-panel association select only the current field's panel.
- Date traces identify group resolution, control resolution, opening, association, navigation, option selection and verification stages.
- Submit, save, clear, add and delete controls remain untouched.

## Verification boundary

Automated Chromium tests can validate the packaged extension and the supplied DOM Harness. They do not establish that a date picker was opened and its final value changed on a live Microsoft Edge recruitment page. That claim requires separate manual Edge evidence.
