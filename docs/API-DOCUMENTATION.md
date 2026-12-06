# QueueLess REST API

Base path: `/api`

## Health

`GET /api/health` — checks API and PostgreSQL connectivity.

## Menu

- `GET /api/menu` — returns active menu items: `id`, `name`, `category`, `price`, `available`.
- `POST /api/menu` — JSON body `{ "name": "Veg Puff", "category": "Snacks", "price": 25 }`.
- `PATCH /api/menu/:id` — JSON body `{ "available": false }`.
- `DELETE /api/menu/:id` — deactivates the item; historical order item names remain intact.

## Orders

- `GET /api/orders` — returns orders and their line items.
- `POST /api/orders` — JSON body:

  ```json
  {
    "name": "21CS104",
    "items": [{ "id": 1, "qty": 2 }],
    "paymentMethod": "Counter",
    "paymentStatus": "due",
    "pickupSlot": null
  }
  ```

- `PATCH /api/orders/:token` — JSON body `{ "status": "Preparing" }`.

Valid statuses: `Placed`, `Preparing`, `Ready`, `Collected`, `Cancelled`.

The API obtains item prices from PostgreSQL and computes the order total on the server. It validates quantities and item availability and inserts the order and order items in one transaction.

## Authentication note

The supplied user interface is a demonstration interface with a client-side PIN. For ease of running the included demo, API mutation routes are open when `ADMIN_API_KEY` is not configured. If `ADMIN_API_KEY` is configured, mutation routes require an `x-admin-key` header. The included frontend does not implement a secure way to provide this key; do not set it unless you first add a proper authenticated staff interface. Never expose a permanent secret in public browser code.
