**Local template (offline mode) — Needs changes**

The submission is a starting point but it's not yet at the bar for this sprint. Specific things to address:

1. **Coverage**: only the happy path is exercised. Add at least one test for the failure case (e.g. invalid input, missing field, 4xx response).
2. **Structure**: the function is doing too much. Split it into smaller units so each one can be tested and reviewed independently.
3. **Naming**: a couple of the variable names (`tmp`, `data2`) don't tell the next reader what the value represents. Rename them.

Once those are in, re-submit and we'll do another pass.