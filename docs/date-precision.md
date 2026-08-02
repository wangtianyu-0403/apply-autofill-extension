# Date precision

The profile stores dates as `{ value, precision }`, where precision is `month` (`YYYY-MM`) or `day` (`YYYY-MM-DD`). Month values validate months 01-12; day values must be real calendar dates, including leap-year rules.

| Local value | Page requirement | Result |
| --- | --- | --- |
| day | day | Keep the full date |
| day | month | Truncate safely to `YYYY-MM` |
| month | month | Keep the month |
| month | day | `needs-date-day`; ask the user for a day |

Version 1 string dates migrate according to their validated format. Profiles with a schema version newer than this extension are rejected rather than silently downgraded.

The packaged-extension Chromium Harness covers `AntDayDatePickerAdapter` and `PhoenixMonthDatePickerAdapter`. Both adapters re-resolve their semantic locator before interaction, dispatch the full pointer/mouse activation sequence, associate a newly visible or reused Portal, select one exact option, re-resolve the source control, and verify its displayed value. They never write a readonly picker input to simulate success.

`DateFillTrace` records group/control resolution, open dispatch, panel wait and association, navigation, option selection, and value verification. Full day values are masked as `YYYY-MM-**` in exported diagnostics. Live Edge recruitment-page verification is still pending and is not implied by the Harness result.
