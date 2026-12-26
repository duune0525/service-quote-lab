# Service Quote Lab

Open index.html locally. Load sample job for a first look, then replace the placeholder service prices, times and costs in Services and settings. Run checks with: node test.js

- Build a quote from service quantities, travel, a discount, minimum job adjustment, entered tax and a deposit. Check/uncheck tax for each service; travel and the minimum adjustment have separate tax choices, initially off.
- Round each service line half away from zero to cents. Allocate the rounded service discount proportionally to taxable services, then calculate tax and deposit. Fractional-cent rates remain visible.
- Copy customer text (including address/note, validity date and remaining balance) or print/save PDF. If clipboard access fails, a dialog lets you select and copy the text yourself.
- The owner view estimates earnings after entered supplies and vehicle cost, before overhead and income tax. It is excluded from printing and copied customer text. Missing service time flags the hourly estimate as incomplete.
- Download a service CSV template or import comma, semicolon or tab files. Required: name, price. Optional: unit, minutes, supplies, qty, taxable (yes/no). Imports replace the catalog only after all rows validate.
- Save/open JSON projects. Browser saving is best effort and reports failures. Catalog and quantity tables show 100 services per page; there is no fixed service-count cap.

Limits: placeholder prices/times are not market data. Choose the currency and tax treatment yourself; all dollar amounts must use the same currency. Percentages must be 0-100; invalid values are reported, never silently capped. Calculated totals above 1 trillion are rejected to protect precision. Files are limited to 5 MiB and pasted CSV to 5,242,880 characters. No automatic messages, bookings or payments. Data stays on this device unless you copy, print or save it.
