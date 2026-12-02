# Testing Documentation

## 1. Overview

The project uses **Vitest** as its testing framework and **Supertest** for HTTP end-to-end testing.

Tests are organized into two main categories:

- **Unit Tests:** Located inside the `src` directory. They focus on testing individual services, controllers, guards, and application components.
- **End-to-End (E2E) Tests:** Located inside the `test` directory. They verify application behavior through HTTP requests.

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

## 5. Running Tests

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

## 6. Testing Notes

- Unit tests focus on individual application components and use isolated setups and mocked dependencies where appropriate.
- E2E tests initialize the NestJS application and verify HTTP behavior.
- Coverage percentages reflect the executed unit test suite and should not be interpreted as proof that every application path is tested.
- E2E test results are reported separately from the unit test coverage report.

## 7. Latest Test Execution Results

Execution date: 2026-12-02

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
