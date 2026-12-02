# HoneyFinder Database and API Setup

this folder contains the PostgreSQL files for the HoneyFinder seller search
the mobile app does not connect directly to PostgreSQL, the app sends requests to the backend API, the backend API connects to PostgreSQL.

## Database files

- `01_schema.sql` creates the `zip_codes` and `sellers` tables
- `02_seed.sql` adds fake ZIP codes and fake sellers
- `03_search_queries.sql` searches for active sellers near a ZIP code
- `04_invalid_fk_test.sql` checks that an invalid ZIP code is rejected
- `05_platform.sql` additive migration: users/sessions, seller status, products, media metadata, favorites, reviews, reports, notifications, admin audit

The data is for local testing and the ZIP coordinates are approximate.

## Run the database files

from the project root please run this files in this order:

```bash
psql -h 127.0.0.1 -U YOUR_DB_USER -d YOUR_DB_NAME -f database/01_schema.sql
psql -h 127.0.0.1 -U YOUR_DB_USER -d YOUR_DB_NAME -f database/02_seed.sql
psql -h 127.0.0.1 -U YOUR_DB_USER -d YOUR_DB_NAME -f database/05_platform.sql
psql -h 127.0.0.1 -U YOUR_DB_USER -d YOUR_DB_NAME -f database/03_search_queries.sql
```

`05_platform.sql` is forward-only and preserves existing seller IDs and seed rows. It marks existing sellers `status = 'approved'` so public search keeps working.

remember to replace `YOUR_DB_USER` and `YOUR_DB_NAME` with the values from your own database setup

The fourth file should be run separately:

```bash
psql -h 127.0.0.1 -U YOUR_DB_USER -d YOUR_DB_NAME -f database/04_invalid_fk_test.sql
```

this file is expected to fail because it tries to use ZIP code `99999` and that ZIP code does not exist in the `zip_codes` table

## Backend setup

the backend is inside the `server` folder

from the project root run:

```bash
cd server
npm ci
npm test
npm run dev
```

the server uses these environment variables:

```text
PORT
HOST
BASE_PATH
PGHOST
PGPORT
PGDATABASE
PGUSER
PGPASSWORD
```

create a local `.env` file for these values, the `.env` file is ignored by Git and must never be committed

example local settings:

```env
PORT=3002
HOST=127.0.0.1
BASE_PATH=
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=YOUR_DB_NAME
PGUSER=YOUR_DB_USER
PGPASSWORD=YOUR_LOCAL_PASSWORD
```

## API checks

also the health endpoint checks both the API and the database:

```bash
curl -i http://127.0.0.1:3002/health
```

a successful response is:

```json
{"status":"ok","database":"ok"}
```

the seller endpoint returns active sellers:

```bash
curl -i http://127.0.0.1:3002/sellers
```

The radius search uses a ZIP code and a distance:

```bash
curl -i "http://127.0.0.1:3002/sellers/near?zip=93301&miles=25"
```

the expected active sellers should be:

- Central Valley Apiary
- Northeast Hive Co.
- Shafter Orchard Bees
- Westside Wildflower Honey

the inactive seller `Taft Seasonal Hives` should not appear

## Verified local results

the SQL query returned four active sellers near ZIP code `93301`:

- Central Valley Apiary — 0.09 miles
- Northeast Hive Co. — 2.91 miles
- Westside Wildflower Honey — 3.36 miles
- Shafter Orchard Bees — 16.69 miles

the API returned the same sellers, the API displays rounded distances:

- 0.1 miles
- 2.9 miles
- 3.4 miles
- 16.7 miles

an invalid ZIP returns a `404` response:

```bash
curl -i "http://127.0.0.1:3002/sellers/near?zip=99999&miles=25"
```

an invalid radius returns a `400` response:

```bash
curl -i "http://127.0.0.1:3002/sellers/near?zip=93301&miles=bad"
```

when PostgreSQL was stopped the health endpoint returned `503` and seller requests returned a handled `500` response
after PostgreSQL was started again the health endpoint returned `200` and the API reconnected successfully

## Platform accounts (local fake users)

From `server/`:

```bash
npm run seed:dev-users
```

Creates fake `consumer.dev@example.test`, `seller.dev@example.test`, and `admin.dev@example.test` accounts for local testing. Password is printed by the script (local only). Admin cannot be registered through the public API.

API documentation: `server/API.md`

## Isolated API / integration tests

Unit tests in `server/` (`npm test`) do **not** touch PostgreSQL and must stay independent of it.

Integration tests (when you enable them) **must** use a separate database named exactly `honeyfinder_test`. The server test harness refuses to run against `honeyfinder` or any other database name. Do **not** grant `CREATEDB` to the application role (`honeyfinder_app`). Do **not** point destructive tests at the local development database.

A PostgreSQL administrator (superuser) can create the isolated database with:

```bash
# Run as a PostgreSQL superuser / admin — not as honeyfinder_app.
# Does not grant CREATEDB to the application role.
psql -h 127.0.0.1 -U postgres -d postgres -c "CREATE DATABASE honeyfinder_test OWNER honeyfinder_app;"
```

Then apply schema migrations to `honeyfinder_test` the same way as development (using admin credentials as needed), and point integration-test env at `PGDATABASE=honeyfinder_test` only.

## Current limits

this is still a local prototype so:

- The seller data is fake
- ZIP locations are approximate
- Production deployment is not complete
- Outbound email and binary image storage require provider configuration
- Automated API testing still needs expansion beyond unit tests
- Real seller data has not been added

please remember to replace all `YOUR_...` values with your own local database settings

use your own PostgreSQL username and password, the password belongs only in your local `.env` file
do not put it in GitHub, the README or the `psql` commands

the `psql` commands will ask for your password when they run
