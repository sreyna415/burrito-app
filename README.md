# Pancho Villa Group Order

A shared group ordering app for Pancho Villa Taqueria in San Francisco. Guests can choose from the restaurant's burritos, bowls, and tacos and see the roster. Organizers can mark orders complete, delete an order, and export a CSV to submit through the restaurant's [online ordering page](https://www.sfpanchovilla.com/online-ordering). The app collects group choices; it does not submit restaurant orders or process payment.

## Stack

- React and Vite frontend
- Node.js and Express API
- MySQL database
- Nginx reverse proxy for the web app and `/api` routes

## Configuration

Copy `.env.example` to `.env` and set unique values for `DB_PASSWORD` and `ADMIN_PASSWORD`. Keep `.env` private; it is excluded from Git.

## Build and run

Build the frontend with `cd frontend && npm ci && npm run build`. Start the database and API from the project root with `docker compose up -d --build`. Configure Nginx to serve `frontend/dist` and forward `/api/` requests to the `api` service on port 3000.

MySQL data is stored in the named `mysql_data` volume. `mysql/init.sql` defines the schema for a fresh database.
