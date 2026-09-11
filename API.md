# Invoice Generator API

Programmatic access so agents and scripts can do what a signed-in user can:
create and manage invoices, email them, manage companies and customers, and read
dashboard metrics. Every request acts **as the user who owns the API key**.

- **Base URL:** `https://<your-app-domain>/api/v1`
- **Auth:** `Authorization: Bearer <key>` (or `x-api-key: <key>`)
- **Machine-readable spec:** `GET /api/v1/openapi.json` (public, no auth)

## 1. Get an API key

In the app, go to **Settings → API Keys**, give the key a name, and click
**Create**. The secret (`inv_live_…`) is shown **once** — copy it immediately.
Keys are user-scoped, hashed at rest, and can be revoked anytime from the same
screen.

## 2. Response envelope

- Success: `{ "data": ... }` (HTTP 200, or 201 on create)
- Error: `{ "error": { "message": "...", "details": [...] } }`
  - `401` missing/invalid/revoked key · `400` validation (`details` lists the
    offending fields) · `404` not found · `503` email not configured · `500`
    server error

## 3. Endpoints

| Method & path | Description |
|---|---|
| `GET /invoices` | List your invoices |
| `POST /invoices` | Create an invoice |
| `GET /invoices/{id}` | Fetch one invoice |
| `PATCH /invoices/{id}` | Update fields (only supplied fields change) |
| `DELETE /invoices/{id}` | Delete an invoice |
| `POST /invoices/{id}/send` | Email the invoice (HTML + PDF) to its customer |
| `GET /customers` · `POST /customers` | List / create customers |
| `GET·PATCH·DELETE /customers/{id}` | Fetch / update / delete a customer |
| `GET /companies` · `POST /companies` | List / create company profiles |
| `GET·PATCH·DELETE /companies/{id}` | Fetch / update / delete a company |
| `GET /metrics` | Dashboard metrics (amounts grouped by currency) |

## 4. Examples

Set your key once:

```bash
export INV_KEY="inv_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
export INV_URL="https://your-app-domain/api/v1"
```

### Create an invoice

Only `customer` and `items` are required. Server fills the rest — `invoiceNumber`
(auto), `date` (today), `dueDate` (today + 30d), `status` (`draft`), `currency`
(your account default), and all ids/timestamps.

```bash
curl -s -X POST "$INV_URL/invoices" \
  -H "Authorization: Bearer $INV_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "customer": {
      "name": "Acme Corp",
      "email": "billing@acme.example",
      "address": "1 Market St", "city": "London", "country": "UK"
    },
    "items": [
      { "description": "Design work", "quantity": 10, "rate": 75, "type": "hours" },
      { "description": "Hosting (annual)", "quantity": 1, "rate": 240 }
    ],
    "taxRate": 20,
    "notes": "Thanks for your business.",
    "currency": "GBP"
  }'
```

Response: `{ "data": { "id": "…", "invoiceNumber": "INV-…", ... } }`.

### Send the invoice by email

Emails the customer (override with `recipientEmail`), attaches the PDF, and flips
a `draft` to `sent`. Requires `RESEND_API_KEY` server-side, else `503`.

```bash
curl -s -X POST "$INV_URL/invoices/<INVOICE_ID>/send" \
  -H "Authorization: Bearer $INV_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "message": "Please find your invoice attached." }'
```

### Update status

```bash
curl -s -X PATCH "$INV_URL/invoices/<INVOICE_ID>" \
  -H "Authorization: Bearer $INV_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "status": "paid" }'
```

### List invoices / read metrics

```bash
curl -s "$INV_URL/invoices"  -H "Authorization: Bearer $INV_KEY"
curl -s "$INV_URL/metrics"   -H "Authorization: Bearer $INV_KEY"
```

`metrics` returns totals, a status breakdown, collected/outstanding/overdue, and
this-month vs previous-month figures. Monetary sums are grouped by currency
(`amountByCurrency` / `revenueByCurrency`) rather than converted, so they stay
exact.

## Notes

- **Customer/company updates are whole-object.** `PATCH /invoices/{id}` with a
  `customer` replaces the embedded customer snapshot (send `name` + `email`).
- **`accountId`** on an invoice selects which saved bank account is printed on
  the PDF; omit it to use your default account (if any).
- Keys can be revoked at any time; a revoked key returns `401`.
