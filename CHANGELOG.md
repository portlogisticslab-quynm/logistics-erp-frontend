# Changelog

## V1.0.0-alpha.29 — Reverse payments, credit notes in revenue

Goes with backend alpha.29 (merge after alpha.28).

- Job 360 → Finance: each payment of a customer or supplier invoice has **Reverse** (users with `invoice.void`, not on
  a closed Job). It asks for a reason; the payment stays listed, struck through, with "reversed: reason".
- Revenue header shows "Lines … less credit notes … (before VAT)" when a credit note lowered revenue.
- New documentation status label: "Chứng từ cần kiểm tra" (TO_CHECK).
- 1 new test (87 in total).

## V1.0.0-alpha.28 — Two-factor sign-in

Goes with backend alpha.28 (merge both together).

- Sign-in continues with a 6-digit code from an authenticator app (or a recovery code) when the user has two-factor
  sign-in on. Users whose role requires it (admin and accounting in production) set it up during that sign-in: QR code,
  first code, then 10 recovery codes shown once.
- New page **Two-factor sign-in** (left menu): turn it on, or off with password and code when the role allows it; shows
  how many recovery codes are left.
- Users page: "2FA on" in the status column and **Reset two-factor** (after a confirmation) for admins.
- 5 new tests (86 in total).

## V1.0.0-alpha.27 — Export to MISA

Goes with backend alpha.27 (merge both together).

- Reports page: an **Export to MISA** box for users with `ledger.view` (admin, manager, accounting). Pick a month and
  download the sales vouchers file for MISA (Bán hàng → Nhập từ Excel). After the download the page shows how many
  vouchers, rows and credit notes are in the file, and how many rows need checking (see the file's Note column).
- `downloadFile` returns the response headers. 1 new test (81 in total).

## V1.0.0-alpha.26 — E-invoices through MISA meInvoice (simulated until an account exists)

Goes with backend alpha.26 (merge both together).

- Job 360 → Finance: an **E-invoice** button on each invoice (users with `einvoice.issue`, when the server has
  e-invoices on). The dialog previews buyer, lines, VAT rates, total and total in words, lists what still blocks
  issuing, asks before issuing, shows number, tax office code and lookup code, and checks the status again.
- Simulated mode is marked everywhere (banner in the dialog and Settings, "SIMULATED" tag on the invoice row).
- Void is hidden while a real e-invoice is in force (cancel it in meInvoice first).
- Settings: e-invoice series, meInvoice user and password (write-only), e-mail to the customer, connection test.
- Customers: legal name and address on the edit form. 3 new tests (80 in total).

## V1.0.0-alpha.24 — Job closing and e-mail reminder settings

Goes with backend alpha.24 (merge both together).

- **Job 360 → Closing** tab: the checklist before closing (must be done: revenue, cost, every revenue line invoiced,
  every line with an exchange rate; worth checking: documents, supplier invoices, unpaid invoices and suppliers).
  "Close Job" after a confirmation (admin, manager, accounting), "Reopen Job" with a reason (admin, manager).
- A closed Job shows a badge and a banner; the API refuses changes to its charges, invoices and operations, with a
  Vietnamese message.
- **Settings → E-mail reminders**: on/off, days before a cut-off, days before an invoice is due.
- 2 new tests (77 in total).

## V1.0.0-alpha.23 — Reports and Excel exports

Goes with backend alpha.23 (merge both together).

- **Reports** page (admin, manager, accounting, sales): profit in VND before VAT by Job, customer, route,
  salesperson or month, with margin and a warning for lines without an exchange rate; volume (Jobs, containers,
  TEU, weight, m³) by month, customer, route or mode. Filters: created from/to, mode, direction. Each Job links to
  Job 360.
- **Export Excel** button on Customers, Quotations, Jobs, Operations, Receivables & payables and Reports: the whole
  list with the current search, filters and sort.
- 2 new tests (75 in total).

## V1.0.0-alpha.22 — Documents printed as PDF, company details and logo

Goes with backend alpha.22 (merge both together).

- **Job 360 → Documents → Print from the Job data**: choose booking confirmation, arrival notice, house B/L or
  debit note and what it is for (booking, shipment, HBL, invoice). The bilingual PDF is kept in the Job's documents
  as a new file and downloaded right away.
- **Finance**: "Print debit note" on each invoice and debit note.
- **Quotations**: "PDF" downloads the quotation.
- **Settings**: company details printed on documents (legal name, address, tax code, phone, e-mail, website, bank
  details) and the logo (PNG or JPEG up to 2 MB, preview, remove).
- Document status "Generated from Job data"; new document types BOOKING_CONFIRMATION, ARRIVAL_NOTICE, DEBIT_NOTE.
- 4 new tests (73 in total).

## V1.0.0-alpha.21 — Receivables and payables, supplier invoices, credit limit

Goes with backend alpha.21 (merge both together).

- **Receivables & payables page** (`/ledger`, for admin, manager and accounting): what each customer owes and what is
  owed to each supplier, in VND, not yet due / 0–30 / 31–60 / 61–90 / over 90 days past the due date, with an
  "as of" date. Click a row to see its open invoices (link to the Job). Credit limits can be changed there.
- **Supplier invoices in Job 360**: tick the cost lines without a supplier invoice, choose the supplier from the
  master list, type the supplier's invoice number and dates. Pay them like customer invoices (any currency).
  Cost lines show their supplier invoice and a note when the supplier is not in the master list.
- **Credit limit**: Job 360 warns when the customer is over its limit (unpaid invoices + revenue not yet invoiced).
- **Customers**: edit name, e-mail, phone, tax code, payment terms; credit limit column and dialog (accounting,
  management).
- Dashboard: outstanding payables card. Finance cards: owed to suppliers.
- 4 new tests (69 in total).

## V1.0.0-alpha.20 — Invoices from revenue lines, credit notes, payments in any currency

Goes with backend alpha.20 (merge both together).

- **Issue an invoice or debit note by ticking the revenue lines** not yet invoiced (one currency per invoice), with
  optional number, issue date and due date. Lines on an invoice show its number and can no longer be edited or voided.
- **Invoice table**: type and issue date, amount before VAT + VAT = total (in the invoice currency and in VND),
  paid, credited, outstanding, and each payment (amount received, what it settled, exchange difference, reference).
- **Credit note** dialog on each invoice: amount before VAT, reason, VAT (default: same as the invoice), date.
- **Payment** dialog: amount and currency received, bank rate (VND per 1 unit of the invoice currency when VND is
  received), optional settled amount, payment date and reference.
- Finance cards: invoiced incl. VAT, credit notes, payments received, outstanding, exchange difference, not yet
  invoiced. Settings: number templates for debit notes and credit notes.
- 4 new tests (65 in total).

## V1.0.0-alpha.19 — VAT per charge line

Goes with backend alpha.19 (merge both together).

- Revenue and cost forms have a **VAT** choice (left on "charge code default" the line takes its charge code's VAT
  code). The edit form changes the VAT code or clears it.
- Each line shows its VAT ("VAT STD 8%: 160,000 VND") or "No VAT code"; Revenue and Cost headings show
  before VAT + VAT = total in VND. Job 360 shows revenue including VAT and warns about lines with no VAT code.
- New **VAT** page (menu): VAT codes and their rates by period (STD 8% until 31/12/2026 then 10%, VAT10, VAT5, VAT0,
  KCT, KKKNT), a form to add a rate or a new period, and the default VAT code of each charge code with a
  "to be confirmed by the accountant" mark. Accounting and admins edit; everyone else reads.
- Quotations take an optional VAT code; the list shows revenue + VAT.
- 5 new tests (61 in total).

## V1.0.0-alpha.18 — Multi-currency: everything adds up in VND

Goes with backend alpha.18 (merge both together).

- Job 360 and the Dashboard show revenue, cost, profit, invoiced, received and receivables in **VND**. Charges in
  USD, EUR… are no longer added to VND amounts; each total also lists the original currencies (e.g. 5,000 USD).
- Each charge and invoice line shows its conversion (× 25,480 = 127,400,000 VND), "No exchange rate for <date>"
  when that day has no rate, or "rate locked" once it is on an invoice.
- A warning lists how many lines are missing from the VND totals because their day has no rate.
- Expected figures from the quotation show the VND equivalent at the rate of the Job's creation day.
- New **Exchange rates** page (menu): rates by day and currency, filters by currency and date. Accounting and admins
  can type a rate (it wins over Vietcombank and reconverts the lines of that day) or fetch Vietcombank's rates now.
- 5 new tests (56 in total).

## V1.0.0-alpha.16 — Staging: sign in without a password behind Cloudflare Access

- The sign-in page first asks the API to sign in with the Cloudflare Access identity (`POST /auth/access-login`).
  Behind Access (staging) the app opens straight away without a password; elsewhere the API answers 404 and the
  password form shows as before. An e-mail without an account gets a clear message.
- After **Sign out** the page does not sign straight back in for that tab; signing in with a password clears this.
- The Users page shows Access sign-ins.
- Downloads work when `VITE_API_BASE_URL` is a relative address (`/api/v1`), which staging now uses.
- 4 new tests (51 in total).

## V1.0.0-alpha.15 — Phase 1, step 8: web server headers for staging

- nginx sent no security headers at all: a location with its own `add_header` drops the server-level ones. Every
  response now carries `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and a Content Security Policy
  (scripts only from the site itself, API calls over HTTPS); the nginx version is no longer shown.
- The staging stack (backend `deploy/staging`) builds this image and serves it at https://logistics-staging.ose.vn.

## V1.0.0-alpha.14 — Phase 1, step 7: Vietnamese interface and real forms

- The interface is in Vietnamese by default, with a VI/EN switch in the header and on the sign-in page; the choice is
  remembered. Statuses (DRAFT, IN_TRANSIT...) and the usual API error messages are shown in Vietnamese too.
- Vietnamese formats: amounts 1.234.567,5, percentages 20,00%, dates 05/12/2026 and 05/12/2026 14:30.
- No more browser prompt()/confirm(): editing a shipment, booking, B/L, cargo, container, milestone, document,
  revenue or cost opens one form with all its fields; only changed fields are sent. Voiding, deleting and cleaning
  duplicates ask in an in-page dialog; recording a payment asks for the amount and a reference in one form.
- Statuses of shipments, bookings, containers, B/L, milestones and documents are picked from fixed lists, and the
  Operations page can filter shipments, containers and B/L by status.
- Job 360 KPIs show the Job currency instead of "$".
- Texts are written in English in the code and translated in `src/i18n.vi.ts`; a test fails when a text has no
  Vietnamese entry or a translation loses a `{placeholder}`. 9 new tests (47 in total). Works with backend alpha.13.

## V1.0.0-alpha.13 — Phase 1, step 6: document storage on R2

- Downloads use a short-lived link from the API (`.../download-link`): straight from Cloudflare R2 in production, or
  a signed API address with local storage. The browser downloads the file itself instead of holding it in memory.
- The upload form only offers accepted types (PDF, images, Excel, Word, TXT) and refuses wrong types, empty files
  and files over 20 MB before uploading.
- 4 new tests (38 in total). Needs backend alpha.13.

## V1.0.0-alpha.12 — Phase 1, step 5: search, filters and pagination

- Customers, Quotations and Jobs search, filter, sort and page on the server (25 rows a page). Search waits until
  typing pauses; search text, filters, sort and page are kept in the address bar, so a filtered list can be
  bookmarked and the Back button returns to it. "Clear filters" resets everything.
- Jobs: search also finds container and B/L numbers; filters for financial status, mode, direction and created
  date. Quotations: status, mode, customer and created date. Both lists show the customer name.
- New **Operations** page: every shipment, container and bill of lading across your Jobs, each linked to its Job 360.
- "Convert to Job" opens the new Job without reloading the app.
- 3 new tests (34 in total). Needs backend alpha.12 (list endpoints now return pages).

## V1.0.0-alpha.11 — Phase 1, step 4: master data and automatic numbering

- Forms pick from the company's master data: ports for origin/destination (suggestions, UN/LOCODE), carriers and
  suppliers (suggestions), charge codes, currencies and container types (lists). Revenue forms only offer revenue or
  shared charge codes, cost forms cost or shared ones. Old values stay selectable.
- Quotation, Job and invoice numbers are automatic when left empty. "Convert to Job" no longer asks for a number and
  opens the new Job.
- Quotations get a direction (Export / Import / Domestic).
- New **Master data** page (everyone reads; admins add, rename, deactivate) and **Settings** page (admins: branch
  code and numbering templates with a preview of the next numbers).
- 6 new tests (31 in total). Needs backend alpha.11.

## V1.0.0-alpha.10 — Phase 1, step 3: safer sign-in

- Sessions renew themselves: when the 15-minute access token expires, the app gets a new one from the HttpOnly
  refresh cookie and retries the request once (one shared refresh for parallel requests). Every API call is sent with
  `credentials: 'include'`, so the frontend and API must be on the same site and listed in the API's `CORS_ORIGINS`.
- Logout also ends the session on the server.
- "Forgot password?" on the sign-in page, and a page to set a new password from the e-mailed link
  (`/reset-password?token=...`), also used by invitations.
- Users page: invite by e-mail (default) or hand over a password; sign-in log (time, e-mail, IP, result).
- 8 new tests (25 in total). Needs backend alpha.10.

## V1.0.0-alpha.9 — Phase 1, step 2: users and roles

- Buttons and forms follow the signed-in user's permissions (from `/auth/me`): read-only users see no edit controls,
  ops cannot touch finance, sales cannot approve quotations, and so on. The backend enforces the same rules.
- Financial records (revenue, cost, invoices) can only be voided; the Delete buttons are gone.
- New **Users** page for admins: add a user (temporary password shown once, or set by the admin), change role,
  lock/unlock, reset password. An admin cannot change their own role or lock themselves.
- New **Change password** page; users with a temporary password must change it before using the app.
- 7 new tests (17 in total). Needs backend alpha.9.

## V1.0.0-alpha.8 — Phase 1, step 1: multi-tenant

- Header shows the signed-in user's company (from login, refreshed from `GET /auth/me`) and the user name and role,
  instead of the fixed "Logistics_managment" title. Needs backend alpha.8.
- `getStoredUser()` / `storeUser()` replace direct `localStorage` access; a malformed cached user is ignored.
- 3 new tests for the app shell (10 in total).

## V1.0.0-alpha.7 — Phase 0: foundation (no new features)

- Fixed: `npm run build` failed (`import.meta.env` and CSS import had no type declarations).
- All dependencies pinned to exact versions; build tools moved to devDependencies; Node 22.
- Job 360 (one 22 KB file) split into `pages/job360/` — a `useJob360` hook plus one component per tab. Screens and
  API calls are unchanged.
- Minified pages reformatted; API response types in `types.ts`; no more `any`; stricter TypeScript checks.
- Login no longer pre-fills or prints demo credentials.
- Version label read from `package.json`.
- Vitest + Testing Library: 7 tests (Job 360 tabs, add revenue, error display, API client).
- Production Docker image: static build served by nginx with SPA fallback (was the Vite dev server).
- GitHub Actions: typecheck, tests, build, Docker build.

## V1.0.0-alpha.6

Initial Job 360 vertical slice (see backend CHANGELOG).
