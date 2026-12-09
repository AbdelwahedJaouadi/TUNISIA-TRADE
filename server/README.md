# TUNISIA TRADE API

Private Node.js/Express API for the TUNISIA TRADE frontend.

## Required Render environment variables
- `MONGODB_URI`: connection string scoped to database `TUNISIA-TRADE`.
- `CLIENT_ORIGIN`: exact allowed frontend origin(s), comma-separated.
- `NODE_ENV=production`
- `JWT_SECRET`: random secret with at least 32 characters.
- `BOOTSTRAP_TOKEN`: one-time secret for creating the first administrator.

## First administrator
Send `POST /api/auth/bootstrap` with JSON `{ "email": "...", "password": "..." }` and header `x-bootstrap-token: <BOOTSTRAP_TOKEN>`. The endpoint locks automatically after the first user exists. Use a password of at least 12 characters. Never commit secrets.

## Current protected API
- `POST /api/auth/login`, `GET /api/auth/me`
- `GET/POST/PATCH /api/products`
- `GET/POST/PATCH /api/suppliers`
- `GET/POST /api/supplier-products`
- `GET /api/audit` (admin only)

Purchase-order and partial-receipt endpoints are not yet exposed. Their lifecycle, tax configuration and immutable company/tax snapshots must be implemented before orders can be issued.