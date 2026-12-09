# TUNISIA TRADE API

Private application API service for the TUNISIA TRADE frontend.

## Runtime configuration

Set these values in the hosting provider's secret environment settings:

- `MONGODB_URI`: MongoDB connection string for the dedicated `TUNISIA-TRADE` database.
- `CLIENT_ORIGIN`: allowed frontend origin, for example `https://tunisia-trade.onrender.com`.
- `NODE_ENV`: `production`.

The API exposes:
- `GET /`: service identity.
- `GET /health`: process liveness.
- `GET /ready`: MongoDB readiness.

Business data routes are intentionally not exposed yet. They must be implemented with authentication, authorization, validation, and audit logging before production use.
