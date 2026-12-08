# Testing Documentation

## 1. Overview

The project uses **Vitest** as its testing framework and **Supertest** for HTTP end-to-end testing.

Testing activities are divided into three main categories:

- **Unit Tests:** Located inside the `src` directory. They focus on testing individual services, controllers, guards, and application components using isolated setups and mocked dependencies where appropriate.
- **End-to-End (E2E) Tests:** Located inside the `test` directory. They verify application behavior through HTTP requests.
- **Manual API and Integration Testing:** Performed using `curl` and database commands to validate API responses, authentication, pagination, search, migrations, and integration between application modules.

## 2. Testing Configuration

The project uses two separate Vitest configurations:

| Configuration | Purpose |
|---|---|
| `vitest.config.ts` | Runs unit tests matching `*.spec.ts` |
| `vitest.config.e2e.ts` | Runs E2E tests matching `*.e2e-spec.ts` |

### Available Test Commands

| Command | Description |
|---|---|
| `npm test` | Runs all unit tests |
| `npm run test:watch` | Runs tests in watch mode |
| `npm run test:e2e` | Runs end-to-end tests |
| `npm run test:cov` | Runs unit tests and generates a coverage report |

## 3. Unit Test Scope

Unit tests are located throughout the `src` directory.

The implemented tests cover the following areas:

| Module | Testing Scope |
|---|---|
| App | Root application controller behavior |
| Authentication | Registration, login, token refresh, JWT strategy, inactive users, and refresh-token revocation |
| Bookings | Input validation, booking rules, pricing, availability, transactions, cancellation, quotations, access control, and administrative status changes |
| Booking Statuses | Booking status retrieval |
| Payments | Payment validation, deposits, full payments, ownership checks, status validation, rollback, and concurrent payment scenarios |
| Permissions | Permission lookup and authorization behavior |
| Roles | Role-related service operations |
| Users | Administrative user listing, filtering, status updates, and role management |
| Event Types | Listing, creation, updating, deletion, and duplicate validation |
| Database Seeders | Seeding roles, administrators, event types, booking statuses, and permissions, including idempotency |

**Unit Test Coverage Note:**

The current automated unit test suite contains 19 test files. Dedicated automated unit test files for the Bands and Event Customization modules were not present in the inspected test suite. Some of their API functionality was validated manually, as described below.

## 4. End-to-End Test Scope

The E2E test is located at:

`test/app.e2e-spec.ts`

It uses:

- NestJS Testing utilities to initialize the application.
- Supertest to send HTTP requests.
- Vitest to execute and report test results.

The current E2E test verifies:

1. Successful application initialization.
2. The root endpoint (`GET /`) responds with HTTP status `200`.
3. The response body contains `Hello World!`.
4. The application is closed after the test.

**Scope note:** The current E2E suite covers the root endpoint only. It does not represent full E2E coverage of all API modules.

## 5. Manual API and Integration Testing

In addition to automated tests, several API endpoints and application behaviors were tested manually using `curl`.

### 5.1 Authentication

Manual API testing included obtaining an access token through the login endpoint and using it to access protected endpoints.

| Endpoint | Validation |
|---|---|
| `POST /api/v1/auth/login` | Login and access-token retrieval |
| Protected API endpoints | Authentication using a Bearer access token |
| Protected endpoint with expired/invalid token | Correct rejection with HTTP `401 Unauthorized` |

An expired token was encountered during testing. The API correctly returned:

```json
{
  "message": "Unauthorized",
  "statusCode": 401
}
```

After obtaining a valid access token, protected endpoint requests succeeded.

### 5.2 Bands API

The Bands API was manually tested for listing, searching, pagination, and total-count retrieval.

| Test | Request / Scenario | Expected Result |
|---|---|---|
| List bands | `GET /api/v1/bands` | Returns the bands list |
| Search by Arabic name | `?search=ليالي` | Returns matching bands |
| Search by band type/name keyword | `?search=إيقاع` | Returns matching bands |
| Search with no matches | `?search=xyz-no-match` | Returns an empty result |
| First pagination page | `?page=1&limit=2` | Returns 2 items |
| Second pagination page | `?page=2&limit=2` | Returns the next 2 items |
| Search with pagination | `?search=إيقاع&page=1&limit=2` | Returns matching results with pagination metadata |
| Page beyond available results | `?page=999&limit=2` | Returns an empty `items` array |
| Total bands count | `?limit=1` | Returns the total number of matching bands |

The paginated response structure was verified:

```json
{
  "items": [],
  "total": 6,
  "page": 1,
  "limit": 1
}
```

The actual response returned `total: 6`, confirming that the API reports the total number of bands independently of the page limit.

### 5.3 Event Customization API

The Event Customization endpoints were manually tested after implementing the module and applying its database migration.

| Endpoint | Validation |
|---|---|
| `GET /api/v1/event-types` | Successfully retrieved event types using an authenticated request |
| `GET /api/v1/event-customization/styles/{themeId}/performances` | Successfully retrieved performances associated with the selected style |

The performances response was checked for fields including:

- Performance name and details.
- Duration.
- Default performers count.
- Estimated price.

### 5.4 Monitoring API

The Prometheus metrics endpoint was checked manually.

| Endpoint | Expected Result | Observed Result |
|---|---|---|
| `GET /api/v1/metrics` | HTTP `200` | HTTP `200` |

This confirmed that the metrics endpoint was accessible through the running application.

### 5.5 Basic API Response-Time Check

A basic response-time check was performed against:

`GET /api/v1/bands`

Three consecutive requests returned HTTP `200`.

| Request | HTTP Status | Response Time |
|---|---:|---:|
| 1 | 200 | 0.029510 seconds |
| 2 | 200 | 0.017198 seconds |
| 3 | 200 | 0.013485 seconds |

These measurements are basic manual observations, not a formal load or stress test.

## 6. Database and Migration Validation

Database-related validation was performed alongside application development.

The following activities were completed:

- Executed TypeORM migrations using `npm run migration:run`.
- Successfully applied the Event Customization catalog migration.
- Validated database-backed API responses after migration execution.
- Verified that seeded event types and related customization data could be retrieved through the API.
- Tested database seeder behavior through automated unit tests, including idempotency.
- Added and validated database indexes for frequently queried entities and relationships.

The database indexes include indexes related to:

- Users and user roles.
- Bookings, including user/date, band/event date, and status.
- Payments and booking/date.
- Bands and creation date.
- Band media, packages, songs, and add-ons.
- Refresh tokens and role permissions.
- Event styles and event performances.
- Event type names and review booking relationships.

Database index creation and migration execution are database/schema validation activities; they should not be interpreted as a dedicated database load test.

## 7. Build, Lint, and CI Validation

The project also uses build and lint checks as part of its development validation process.

| Check | Command | Result |
|---|---|---|
| TypeScript/NestJS build | `npm run build` | Successfully completed |
| Lint | `npm run lint` | Completed with warnings only |
| Unit tests | `npm test` | Verified separately |
| E2E tests | `npm run test:e2e` | Verified separately |

### Continuous Integration

The GitHub Actions workflow is configured in:

`.github/workflows/ci.yml`

It runs on pushes and pull requests targeting the `develop` branch.

The workflow uses Node.js 22 and includes:

- Dependency installation using `npm ci`.
- Lint execution.
- Application build.
- Unit test execution.

Deployment documentation is maintained separately in `docs/CI-CD.md`. Production deployment is documented as proposed because a production hosting environment has not yet been configured.

## 8. Running Tests

Run unit tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run E2E tests:

```bash
npm run test:e2e
```

Generate the unit test coverage report:

```bash
npm run test:cov
```

Run the application build:

```bash
npm run build
```

Run lint:

```bash
npm run lint
```

## 9. Testing Notes and Limitations

- Unit tests focus on individual application components and use isolated setups and mocked dependencies where appropriate.
- E2E tests initialize the NestJS application and verify HTTP behavior.
- Manual API tests were performed using `curl`.
- The Bands and Event Customization APIs received manual endpoint validation, but do not currently have dedicated automated unit test files in the inspected test suite.
- The current E2E suite verifies the root endpoint only; it does not provide full end-to-end coverage of authentication, bookings, payments, bands, or event customization.
- Coverage percentages reflect the executed unit test suite and should not be interpreted as proof that every application path is tested.
- E2E test results are reported separately from the unit test coverage report.
- The response-time measurements are basic checks and do not represent formal performance, load, or stress testing.

## 10. Latest Automated Test Execution Results

Execution date: **2026-12-02**

### Unit Tests

| Metric | Result |
|---|---:|
| Test files passed | 19 |
| Tests passed | 232 |
| Tests failed | 0 |
| Statement coverage | 90.51% |
| Branch coverage | 81.17% |
| Function coverage | 85.81% |
| Line coverage | 91.50% |

### E2E Tests

| Metric | Result |
|---|---:|
| Test files passed | 1 |
| Tests passed | 1 |
| Tests failed | 0 |

The E2E test verifies successful application initialization and the root HTTP endpoint response.

Coverage percentages above are from the Vitest V8 coverage report for unit tests. They do not represent E2E coverage.

### Additional Manual Validation

Additional manual API and pagination checks were completed on **2026-12-03**, including:

- Bands search and pagination.
- Total bands count retrieval (`total: 6`).
- Handling of invalid or expired authentication tokens.
- Verification of paginated response metadata.

These manual checks are separate from the automated test counts and coverage metrics reported above.
