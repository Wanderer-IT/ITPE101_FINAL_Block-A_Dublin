# Brew Go: admin and barista screens

## What was added

**Frontend (same app, same look).** Signing in with a staff account swaps the customer app for the staff app.

| Role    | Screens |
|---------|---------|
| Barista | **Customer Orders** (queue, search, one-tap status buttons) and an order detail page |
| Admin   | Dashboard, **Customer Orders**, Products (stock and show/hide) |

The staff **Orders** page replaces the customer's "Order History". It lists every customer's order with the customer
name, items to make, pickup time and payment, auto-refreshes every 15 s, and has these filters: Active, New, Preparing,
Ready, Past, All.

Status buttons follow the API rules: Paid -> Preparing -> Ready -> Completed. Orders are never marked "paid" by hand.
Only an admin can cancel (only while the order is still awaiting payment).

**Backend** (your customer-only `-main` API, with a small staff layer restored):
- `PATCH /orders/:id/status` (admin or barista; baristas cannot cancel)
- `GET /orders` and `GET /orders/:id` return every customer's orders for staff tokens, with `customer { fullName, phone }`
- `GET /admin/dashboard` (admin)
- `PATCH /products/:id` (admin: stock, availability, price)
- `requireRole` middleware, `scripts/createStaff.js`, OpenAPI entries for the 3 new routes

Customers are unchanged: a customer token still only sees its own orders and gets 403 on the staff routes.

## Setup (3 steps)

1. **Allow the roles in your database** (only if you created the table customer-only). Run
   `Backend/supabase/migrations_staff_roles.sql` once in the Supabase SQL editor.
2. **Create the staff accounts**
   ```
   cd Backend
   npm run staff:create
   ```
   Creates `admin@brewgo.ph / Admin123!` and `barista@brewgo.ph / Barista123!`. Change these passwords before going live.
   Custom account: `npm run staff:create -- barista you@example.com "Strong#Pass1" "Your Name" 09171234567`
3. **Run both apps** as usual (`npm start` in Backend, `npm run dev` in Frontend) and sign in at `/login`.

## Not run here (please check)

My sandbox had no network, so `npm install` could not run. That means I did **not** run the Backend test suite or
`vite build`. What I did verify: every changed file parses, the whole frontend bundles with esbuild with no missing
imports, and the OpenAPI contract test passes except one check that already failed in your upload
("covers 60 endpoints": you had 52, it is now 55). Please run `npm test` and `npm run build` once.

No staff tests were added; the old staff tests were removed with the customer-only change.
