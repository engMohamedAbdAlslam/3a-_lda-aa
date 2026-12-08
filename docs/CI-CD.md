# CI/CD Pipeline Documentation

## 1. Overview

This document describes the Continuous Integration and Continuous Delivery/Deployment approach adopted for the Oradah Backend API.

The project uses GitHub Actions to automate code quality checks, application building, and unit testing.

The current implementation includes an active CI pipeline. The deployment process is documented as a proposed strategy and is not yet automated because a production hosting environment has not been configured.

## 2. Technology Stack

- **Runtime:** Node.js 22
- **Package Manager:** npm
- **Backend Framework:** NestJS
- **Language:** TypeScript
- **Database:** PostgreSQL
- **ORM:** TypeORM
- **CI Platform:** GitHub Actions

## 3. Continuous Integration (CI)

The CI pipeline is defined in:

`.github/workflows/ci.yml`

### Workflow Triggers

The workflow runs automatically when:

- Code is pushed to the `develop` branch.
- A Pull Request targeting the `develop` branch is opened or updated.

### Pipeline Steps

The workflow executes the following steps in order:

1. **Checkout Repository**
   - Retrieves the project source code using `actions/checkout`.

2. **Setup Node.js**
   - Configures Node.js version 22.
   - Enables npm dependency caching.

3. **Install Dependencies**
   - Runs `npm ci` to install dependencies from the lock file.
   - Ensures a consistent dependency installation.

4. **Lint**
   - Runs `npm run lint`.
   - Checks the source and test code for code-quality and potential programming issues.

5. **Build**
   - Runs `npm run build`.
   - Compiles the NestJS application and TypeScript source code.

6. **Unit Tests**
   - Runs `npm test`.
   - Executes the unit test suite using Vitest.

If a step fails, the workflow is marked as failed and the remaining steps are not executed.

## 4. Build Process

The application is built using the NestJS CLI:

```bash
npm run build
```

The compiled application is generated in the `dist/` directory.

The production start command is:

```bash
npm run start:prod
```

This starts the compiled application using Node.js.

## 5. Testing Strategy

The project uses Vitest for automated testing.

### Unit Tests

Command:

```bash
npm test
```

Unit tests validate individual application components and business logic.

### End-to-End Tests

The project also provides an end-to-end test command:

```bash
npm run test:e2e
```

This command is available for testing application flows through the configured E2E test suite.

**Current CI scope:** The GitHub Actions workflow runs unit tests through `npm test`. E2E tests are available but are not currently included in the CI workflow.

## 6. Continuous Delivery / Deployment (CD)

### Current Status

Automated deployment is not currently configured.

The project does not yet have a connected production hosting environment or a deployment target configured in GitHub Actions.

### Proposed Deployment Workflow

Once a production server or hosting platform is selected, the deployment process can follow these steps:

1. Trigger deployment after the CI pipeline succeeds on the approved branch.
2. Prepare the production environment and configure the required environment variables.
3. Retrieve the approved application source code.
4. Install production dependencies.
5. Build the application.
6. Apply database migrations using the project's TypeORM migration process.
7. Start or restart the application using the production start command.
8. Verify application health and availability.

Deployment credentials and sensitive configuration must be stored securely as GitHub Actions Secrets or in the hosting platform's environment configuration.

They must never be committed to the repository.

## 7. Database Migrations

Database schema changes are managed through TypeORM migrations.

The migration command is:

```bash
npm run migration:run
```

Migrations should be applied in the production environment as part of a controlled deployment process, after ensuring that a database backup and recovery plan are available.

## 8. Environment Variables and Secrets

The application requires environment-specific configuration.

Sensitive values such as database credentials, authentication secrets, and external service credentials must be provided through environment variables.

Production secrets must be configured securely in the deployment environment and must not be stored in source control.

## 9. Rollback Strategy

If a deployment causes application errors or service disruption, the recovery process should include:

1. Identify the failed release.
2. Restore the previous stable application version.
3. Check application logs and health.
4. Restore the database from a backup if a database-level recovery is required.

Database migrations must be designed carefully because reverting application code does not automatically reverse database schema changes.

## 10. Verification

The CI workflow was executed successfully on GitHub Actions.

The local verification process also completed successfully:

- Lint completed without errors.
- Application build completed successfully.
- Unit tests completed successfully.

The CI workflow is active on the `develop` branch.

Automated production deployment remains pending selection and configuration of a hosting environment.
