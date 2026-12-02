# Holiday Burrito Party

A shared burrito ordering app for a small event. Guests can place an order, see the roster, and update an eligible order with its private edit code. Organizers can mark orders complete and export a CSV.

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
