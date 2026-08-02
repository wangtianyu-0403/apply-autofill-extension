# Date precision

The profile stores dates as `{ value, precision }`, where precision is `month` (`YYYY-MM`) or `day` (`YYYY-MM-DD`). Month values validate months 01-12; day values must be real calendar dates, including leap-year rules.

| Local value | Page requirement | Result |
| --- | --- | --- |
| day | day | Keep the full date |
| day | month | Truncate safely to `YYYY-MM` |
| month | month | Keep the month |
| month | day | `needs-date-day`; ask the user for a day |

Version 1 string dates migrate according to their validated format. Profiles with a schema version newer than this extension are rejected rather than silently downgraded.

The tested component adapters are `AntDayDatePickerAdapter` and `PhoenixMonthDatePickerAdapter`. They navigate component controls, select one exact option, and verify the visible source value. They never write a readonly picker input to simulate success.
