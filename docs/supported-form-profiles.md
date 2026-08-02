# Supported form profiles

## Automated Harness coverage

- Ant day-level DatePicker: `.ant-calendar-picker`, `.ant-calendar-date-panel`, exact `td[role=gridcell][title="YYYY年M月D日"]` selection and source-value verification.
- Ant work-history structure: sampled labels for company, work nature, company nature, company size, position, industry, annual salary, department, responsibilities/achievements and leaving reason. Native text controls are filled; an unsupported custom select is reported per field.
- Phoenix month DatePicker: `.phoenix-select`, `.phoenix-date-picker`, year navigation, exact month selection and `YYYY-MM` verification.
- Phoenix project structure: project name, start/end month, current state, description and responsibilities.
- Phoenix current checkbox: only the checkbox paired with the same group end date; the disabled state is verified.
- Runtime behavior: pointerdown-only opening, hidden Portal reuse, unrelated panels, full record DOM replacement, two-record isolation, and zero submit/save/add/delete clicks.

`annualSalary` and `leavingReason` always require separate confirmation in the Popup.

The above list describes the supplied sanitized DOM Harness running in Playwright Chromium persistent context. A live Microsoft Edge recruitment page has not yet been used to verify panel opening and final date values, so live-site compatibility remains pending.

## Not confirmed

- Project-history structure on the sampled Ant page.
- Work-history structure on the sampled Phoenix page.
- Date components without supplied and tested DOM samples.
- Automatic creation of additional page records.
