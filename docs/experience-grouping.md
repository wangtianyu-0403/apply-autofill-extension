# Experience grouping

Work and project data remain in the existing `experiences` and `projects` arrays. A page group has a record kind, stable group id, required date precision, sampled field roles, and adapter id.

Ant work history is recognized from a `工作履历` `.form-cell` containing `.ant-form-item` fields and `添加新的工作履历`. The nearest ancestor id suffix matching `_(\d+)$` identifies a record; repeated record containers are a fallback. An unresolved group is `ambiguous-group` and cannot be auto-filled. Section or field numbers are not hard-coded.

Phoenix projects are recognized from a `项目经历` `.ux-standard-form`; each nearest `.form` is one record. Production matching uses these DOM features and labels, not an enterprise hostname.

The Popup only preselects when exactly one page group and one local record of that kind exist. Multiple groups require an explicit selection for each group. Work records cannot map to project groups and no adapter clicks an add button.
