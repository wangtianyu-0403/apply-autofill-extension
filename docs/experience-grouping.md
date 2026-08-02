# Experience grouping

Work and project data remain in the existing `experiences` and `projects` arrays. A scan returns `PageScanResult`, including fields, detected profiles, and content-script-owned record groups. The Popup displays these groups and does not infer a profile or adapter from `recordKind`.

Ant work history is recognized from a `工作履历` `.form-cell` containing `.form-cell-inner` records, `.ant-form-item` fields and `添加新的工作履历`. The nearest ancestor id suffix matching `_(\d+)$` identifies a record without hard-coding section or field numbers. Before each field, the runtime locator resolves the suffix again; an index fallback must be confirmed by multiple sampled labels when more than one record exists. An unresolved group is `ambiguous-group` and cannot be auto-filled.

Phoenix projects start from a strict short title node `项目经历` or `项目经验`. The semantic resolver walks up at most eight levels to the nearest ancestor containing the title and one or more `.ux-standard-form .form` records. The title is not required to be inside `.ux-standard-form`; each nearest `.form` is one isolated record. Production matching uses these DOM features and labels, not an enterprise hostname.

Every field locator carries the scan/profile identity, record kind, group hint, role, label, placeholder and control kind. After each input/change, a short-lived `MutationObserver` waits for a quiet DOM window, then the next step resolves the group and field again. Scan-time `data-apply-autofill-id` remains a scan aid, not the runtime fill key.

The Popup only preselects when exactly one page group and one local record of that kind exist. Multiple groups require an explicit selection for each group. Work records cannot map to project groups and no adapter clicks an add button.
