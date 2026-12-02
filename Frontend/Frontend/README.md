# Brew Go

Brew Go is a mobile-first coffee ordering **Progressive Web App (PWA)**. Customers can browse the menu, order ahead for pickup or delivery, pay online, reorder favorites, and earn rewards. It also works offline for browsing the menu and viewing the saved cart. Store staff (**admin** and **barista** accounts) get their own screens in the same app to run the order queue and manage the menu.

Built for **ITE101: Mobile Application Development, Final Project** (mobile-first E-Commerce PWA with React + Vite).

| | |
| --- | --- |
| Live app | `https://projectfinals-dublin.netlify.app` |
| Backend API | `https://new-folder-t1n5.onrender.com/api/v1` |
| Backup demo video | `<link-to-screen-recording>` |

This repository contains the **frontend only**. It talks to the Brew Go Express.js REST API (`/api/v1`) and never contacts the payment provider (Maya) or any AI service directly.

---

## Features

- **Menu / Dashboard**: search, Hot / Iced / Pastries tabs, and filters stored in the URL so Back and shared links work
- **Product details**: options, quantity stepper, add to cart
- **Cart sheet**: popup bottom sheet with coupon support; totals are always calculated by the server
- **Checkout**: pickup (ASAP or scheduled) or delivery, E-Wallet / Card / Cash (pay at counter, pickup only)
- **Maya payment flow**: redirect to the hosted checkout page, then verify the result with the backend
- **Orders**: history, order details, cancel, reorder
- **Rewards**: points, rewards catalog, redeemable coupons, daily streak check-in, history
- **Favorites**, **Profile** (including saved payment methods), **Contact**
- **AI Assistant**: describe what you're craving and get menu recommendations (labeled "AI-Assisted", with an automatic keyword-search fallback)
- **Auth**: register / login with email or phone, Terms of Service and Privacy Policy acceptance, protected routes
- **PWA**: installable, app-shell precache, update prompt, offline banner
- **Staff app (admin / barista)**: signing in with a staff account swaps the customer app for the staff screens: a live customer-order queue with one-tap status buttons, and (admin only) a sales dashboard and product stock / visibility management. See [Staff app](#staff-app-admin-and-barista).

---

## Tech Stack

| Area | Tools |
| --- | --- |
| UI | React |
| Routing | React Router |
| Build tool | Vite |
| PWA | `vite-plugin-pwa` (Workbox) |
| State | React Context (Auth, Cart, Favorites, Toast, Network status) |
| Styling | Plain CSS (`src/index.css`) |
| Hosting | Netlify over HTTPS |

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- npm
- A running Brew Go API (local or deployed)

### Installation

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd <your-repo>/Frontend

# 2. Install dependencies
npm install

# 3. Create your environment file
cp .env.example .env
```

### Environment variables

Edit `.env`:

```env
VITE_API_BASE_URL=https://new-folder-t1n5.onrender.com/api/v1
```

Anything prefixed with `VITE_` is bundled into the app and visible to users. Do **not** store secret keys here.

### Run the app

```bash
npm run dev
```

Open <http://localhost:5173>.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Serve the production build locally (`--host`, so you can test on your phone) |

The service worker is generated in the production build. To test install, offline mode, and caching, use `npm run build && npm run preview` rather than `npm run dev`.

---

## Project Structure

```
Frontend/
├── public/
│   ├── icons/              # PWA icons (192, 512, maskable, apple-touch)
│   ├── favicon.png
│   └── _redirects          # SPA fallback for Netlify
├── src/
│   ├── api/
│   │   ├── client.js       # The only file that calls fetch(); ApiError + envelope parsing
│   │   ├── endpoints.js    # One thin wrapper per API endpoint
│   │   └── session.js      # Token storage + 401 handler
│   ├── components/         # Reusable UI (ProductCard, CartSheet, BottomNav, ErrorAlert, StaffNav, StaffHeader, ...)
│   ├── context/            # Auth, Cart, Favorites, Toast, NetworkStatus providers
│   ├── hooks/              # useFetch, usePagedList, useDebounce, useOnlineStatus
│   ├── pages/              # One file per route (Home, Checkout, Orders, Rewards, ...)
│   │   └── staff/          # Staff screens: StaffOrders, StaffOrderDetail, AdminDashboard, AdminProducts
│   ├── utils/              # pricing, validators, formatting, errors, idempotency, staff (status labels and next-step rules)
│   ├── App.jsx             # Routes, lazy loading, protected routes; swaps in the staff app for admin / barista
│   ├── main.jsx
│   └── index.css
├── CHECKLIST.md            # API contract and PWA requirements status
├── vite.config.js          # Vite + PWA/Workbox configuration
└── package.json
```

---

## Routes

| Path | Page | Access |
| --- | --- | --- |
| `/` | Home / menu | Public |
| `/products/:id` | Product detail | Public |
| `/ai-assistant` | AI assistant | Public |
| `/contact` | Contact | Public |
| `/login`, `/register` | Authentication | Public |
| `/cart`, `/checkout` | Cart and checkout | Logged in |
| `/payment/success`, `/payment/cancelled` | Payment result | Logged in |
| `/orders`, `/orders/:id` | Order history and details | Logged in |
| `/rewards` | Rewards | Logged in |
| `/favorites`, `/profile` | Account pages | Logged in |
| `*` | Not found | Public |

**Staff routes** (only rendered for admin / barista accounts; a customer or signed-out visitor who opens `/staff/...` is sent to `/login`):

| Path | Page | Admin | Barista |
| --- | --- | --- | --- |
| `/staff` | Redirects to the role's home | Dashboard | Customer Orders |
| `/staff/orders` | Customer Orders (queue) | Yes | Yes |
| `/staff/orders/:id` | Staff order detail | Yes | Yes |
| `/staff/dashboard` | Dashboard | Yes | No |
| `/staff/products` | Products (stock and show/hide) | Yes | No |

While signed in as staff, every other path redirects to `/staff`. The customer pages (menu, cart, checkout, rewards, ...) are not available to staff accounts.

---

## Staff app (admin and barista)

Signing in at `/login` with a staff account replaces the customer app with the staff app (`isStaff` in `AuthContext`, branch in `App.jsx`). The API checks the role on every call; the app only hides what the role may not use.

| Role | Screens |
| --- | --- |
| Barista | **Customer Orders** and the order detail page |
| Admin | **Dashboard**, **Customer Orders**, **Products** |

- **Customer Orders** lists every customer's order (customer name, items to make, pickup time, payment), newest first, searchable by order number and auto-refreshing every 15 seconds. Filters: Active, New, Preparing, Ready, Past, All. This page replaces the customer's "Order History" for staff.
- **Status buttons** follow the API rules: Paid → Preparing → Ready → Completed. Orders are never marked "paid" by hand (the payment provider does that), and only an **admin** can cancel, and only while the order is still awaiting payment. Baristas cannot cancel.
- **Order detail** shows customer name and phone, items with options and notes, price breakdown, payment, status history (with who made each change), and a warning when a payment amount did not match the order. It refreshes every 10 seconds while the order is active.
- **Dashboard** (admin) shows gross sales, paid orders, awaiting payment, orders by status, low-stock items, and payments flagged for a mismatch. It refreshes every 30 seconds.
- **Products** (admin) lists every product including hidden ones, with stock counts; admins can hide/show an item and set its stock with a reason that is saved in the stock history.

| Endpoint (via `staffApi`) | Used for | Role |
| --- | --- | --- |
| `GET /orders` | All customers' orders (staff tokens only) | admin, barista |
| `GET /orders/:id` | Order detail with `customer { fullName, phone }` | admin, barista |
| `PATCH /orders/:id/status` | Move an order forward, or cancel | admin, barista (barista: no cancel) |
| `GET /admin/dashboard` | Dashboard numbers | admin |
| `GET /products` | Product list with stock and hidden items (staff token) | admin |
| `PATCH /products/:id` | Stock (`stock`, `stockReason`) and visibility (`available`) | admin |

**Staff accounts are not created in the app.** Create them with the backend script (see `Backend/docs/STAFF_SETUP.md`): `npm run staff:create` makes `admin@brewgo.ph` and `barista@brewgo.ph` with demo passwords that must be changed before going live. Staff screens need an internet connection; actions are disabled offline.

---

## API Contract

All requests go through `src/api/client.js` to `${VITE_API_BASE_URL}`.

**Success**

```json
{ "success": true, "data": { }, "meta": { } }
```

**Error**

```json
{ "success": false, "error": { "code": "...", "message": "...", "details": { } }, "requestId": "..." }
```

Errors are turned into a typed `ApiError` (`status`, `code`, `message`, `details`, `requestId`, `retryAfter`) and handled consistently:

| Status | Behavior |
| --- | --- |
| 401 | Session cleared, redirect to login, return URL preserved |
| 403 | "Not authorized" message, no redirect loop |
| 409 | Stock conflict or invalid order state, prompt to refresh |
| 422 | Field-level errors shown on inputs (including expired coupons) |
| 503 | AI unavailable, falls back to menu keyword search |
| Network | Friendly offline / unreachable message |

The `requestId` is shown in error alerts as a "Reference" for support.

---

## Payment Flow (Maya Sandbox)

1. The customer submits checkout; the frontend sends `POST /checkout` with an **`Idempotency-Key`** header (`bg-<uuid>`), so a double tap or retry can never create two orders.
2. For online payment, the API returns a hosted checkout URL and the app redirects to it. **The frontend never talks to Maya directly.**
3. After payment, Maya returns the customer to `/payment/success` or `/payment/cancelled`.
4. These pages are **informational only**. They never mark an order paid or cancelled. They call `POST /orders/:id/reconcile` and `GET /orders/:id`, and display whatever status the backend reports (with polling and a "Check again" button while pending).
5. Cash orders (pickup only) are confirmed immediately without a redirect.

---

## PWA & Offline Support

- **Manifest**: standalone display, portrait orientation, with standard and maskable icons
- **Update flow**: `registerType: "prompt"`, so users get a reload prompt when a new version is ready
- **Precache**: the full app shell
- **Runtime caching**

| Resource | Strategy |
| --- | --- |
| Menu data (`products`, `categories`, `branches`) | Stale-While-Revalidate (24 hours, max 100 entries) |
| Product images and icons | Cache First (30 days, max 80 entries) |
| Auth, cart, checkout, orders, payments, users, rewards, favorites, AI, contact | **Network Only** |
| Any `POST` / `PATCH` / `PUT` / `DELETE` to `/api/v1/` | **Network Only** |

- **Staff API calls** (`/admin/*` and every request carrying an `Authorization` header) are always Network Only, so staff screens never show stale orders.
- **Offline UX**: an offline banner is shown, checkout and the AI assistant are disabled, and the cart is viewable from a local copy. Totals are never trusted from that copy.

---

## Security Notes

- No secret keys, payment URLs, or AI keys in the frontend
- Auth token kept in `localStorage` under `brewgo.token`; expired sessions are handled globally
- Role checks are enforced by the API on every request (`requireRole`). The staff screens and `ProtectedRoute role="admin"` only hide what a role may not use; a customer or barista token calling an admin endpoint gets 403
- No `dangerouslySetInnerHTML`; all text is rendered as plain, escaped text
- Client-side validation is for instant feedback only; the server validates again
- Prices, stock, and totals always come from the API, never from AI text or cached data

---

## Deployment

The app is a static single-page app deployed on **Netlify**. The SPA rewrite lives in `public/_redirects`, so direct links like `/products/:id` or `/payment/success` never return a hosting 404.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Environment variable | `VITE_API_BASE_URL` |
| Node version | 22 (set `NODE_VERSION` if the build fails) |

Set `VITE_API_BASE_URL` in Netlify's environment variables before the first build. On the API side, make sure your CORS settings allow the deployed frontend URL.

---

## React Syllabus Coverage

| # | Topic | Where to find it |
| --- | --- | --- |
| 1 | Semantic HTML5 and mobile CSS | `index.html`, `src/index.css` (CSS custom properties, Flexbox/Grid, 480px centered shell) |
| 2 | JSX and modular components | `src/components/` (UI primitives) vs `src/pages/` (route views) |
| 3 | Props and local state (`useState`) | `QuantityStepper`, `BottomSheet`, `CartSheet`, filter tabs in `Home` |
| 4 | Side effects (`useEffect`) | `useFetch` / `usePagedList` (AbortController cleanup), `useOnlineStatus`, cart cache sync |
| 5 | Conditional rendering and lists | `SkeletonLoader`, `EmptyState`, `ErrorAlert` (mapped to backend error codes), keyed lists |
| 6 | Lifting state and Context | `AuthContext`, `CartContext`, `FavoritesContext`, `NetworkStatusContext`, `ToastContext` |
| 7 | Forms and controlled inputs | Login, Register, Checkout, coupon entry, search, AI prompt, Contact (`utils/validators.js`) |
| 8 | Client-side routing | `src/App.jsx`: deep links, `ProtectedRoute` (including `role="admin"`), role-based staff app, payment callback routes, custom 404 |

---

## Mobile Viewports Tested

The UI is built for handheld touchscreens: sticky bottom navigation, slide-up bottom sheets, card layouts, and tap targets of at least 44 × 44 px. On wider screens the app stays a centered 480px shell instead of stretching.

| Viewport | Size (W × H) | Device class | Verified |
| --- | --- | --- | --- |
| Compact mobile (baseline) | 360 × 800 | Small Android | ☐ |
| Standard modern mobile | 390 × 844 | iPhone 14/15/16 | ☐ |
| Large mobile / phablet | 412 × 915 | Pixel / Galaxy | ☐ |
| Compact landscape / tablet | 800 × 600 | Centered mobile shell | ☐ |

> Tick each box after checking it in Chrome DevTools device mode (no horizontal scroll, bottom nav not truncated, sticky action bars working).

---

## Lighthouse Audit (Mobile Preset)

Run Chrome Lighthouse (Mobile device preset) against the **live production URL**, then fill in your scores and add the screenshot or PDF.

| Category | Minimum | My score |
| --- | --- | --- |
| Performance | ≥ 75 | ☐ _ / 100 |
| Accessibility | ≥ 85 | ☐ _ / 100 |
| Best Practices | ≥ 85 | ☐ _ / 100 |
| SEO | ≥ 80 | ☐ _ / 100 |
| PWA installability | 100% pass | ☐ |

Proof: `docs/lighthouse-report.pdf` (or screenshot: `docs/lighthouse.png`)

---

## Checklist

See [`CHECKLIST.md`](./CHECKLIST.md) for the status of the API contract alignment, payment flow, grounded AI interface, PWA, offline, and staff (admin / barista) requirements.

---

## License

Academic project for ITE101: Mobile Application Development. Individual submission.
