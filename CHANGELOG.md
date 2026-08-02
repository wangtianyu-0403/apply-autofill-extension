# Changelog

## Unreleased

- Add validated month/day date precision with version 1 profile migration and future-version rollback protection.
- Add sampled Ant day DatePicker/work-history and Phoenix month DatePicker/project-history adapters.
- Add explicit Popup record mapping, Phoenix current-date handling and per-field risk confirmation.
- Verify through packaged Popup E2E that submit, save and add buttons are never clicked.
- Resolve Ant Design and Phoenix labels from stable form-item containers.
- Classify custom combobox ancestors and report unsupported controls without writing to search inputs.
- Add minimized real-world fixtures and packaged Popup coverage for Ant/Phoenix fields.

## 0.1.0-beta.1 - 2026-08-02

- Recalibrated converging evidence so unambiguous name, mobile and email fields are selected by default without lowering the global threshold.
- Added English full name and desired-role matching with negative-context protection.
- Added a full packaged-extension Popup E2E covering scan, match, default selection, fill, consent protection, no submission, undo and repeat scan.
- Explicitly excluded Radio and Shadow DOM from the Beta support surface until they can work end to end.
- Added extension icons, store copy, manual test checklist and CI-gated Playwright tests.
