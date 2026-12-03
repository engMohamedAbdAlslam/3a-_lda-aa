# Performance Optimization Report

## Project: 3a Al Daa

## 1. Overview

This document describes the performance optimizations implemented in the 3a Al Daa backend API and the performance testing performed to evaluate the Bands endpoint under concurrent requests.

The optimization work focused on:

- Redis caching for frequently accessed event customization data.
- Reducing JavaScript processing complexity when grouping styles by theme.
- Optimizing TypeORM relation loading for the Bands endpoint.
- Mitigating N+1 query patterns through batched relation loading.
- Adding and optimizing database indexes for frequently queried columns.
- Implementing pagination to limit the amount of data returned by list endpoints.
- Supporting combined search and pagination for the Bands endpoint.
- Measuring API response times and reliability using k6.

## 2. Redis Cache-Aside Strategy

### Implementation

Redis caching was implemented in the `EventCustomizationService` using a Cache-Aside strategy.

The following data is cached:

| Data | Cache Key | TTL |
|---|---|---|
| Themes | `event-customization:themes` | 300 seconds |
| Performances by style | `event-customization:style:{styleId}:performances` | 300 seconds |
| All performances | `event-customization:performances` | 300 seconds |

### How It Works

1. The service checks Redis for the requested data.
2. If the data exists, it is returned directly from the cache.
3. If the data is missing, the service retrieves it from PostgreSQL.
4. The retrieved result is stored in Redis with a 300-second TTL.
5. Subsequent requests can reuse the cached result without repeating the same database reads.

### Benefits

- Reduces repeated database reads for frequently requested data.
- Reduces PostgreSQL workload.
- Improves response time for repeated requests.
- Uses TTL expiration to limit how long cached data remains available.

The current implementation relies on TTL expiration rather than explicit cache invalidation when database records change.

## 3. JavaScript Processing Optimization

### Problem

The original implementation grouped styles under their themes using a repeated filtering approach:

- Iterate over every theme.
- Filter the complete styles collection for each theme.

This results in O(T × S) time complexity, where:

- T represents the number of themes.
- S represents the number of styles.

### Optimization

The implementation was changed to use a JavaScript `Map`.

Styles are grouped by theme ID in a single pass. The resulting groups are then associated with their corresponding themes.

### Complexity Comparison

| Implementation | Time Complexity |
|---|---|
| Repeated filtering | O(T × S) |
| Map-based grouping | O(T + S) |

### Benefits

- Avoids repeatedly scanning the complete styles collection.
- Improves scalability as the number of themes and styles increases.
- Reduces unnecessary application-level processing.
- Preserves the expected API response structure.

## 4. TypeORM Relation Loading and N+1 Query Mitigation

### Endpoint

`GET /api/v1/bands`

The endpoint returns bands together with their related data:

- Media
- Songs
- Packages
- Addons
- Contacts
- Performance types

### Implementation

The repository query uses:

```typescript
relationLoadStrategy: 'query'
```

This instructs TypeORM to load relations using separate queries rather than relying on one large joined query.

### N+1 Query Problem

The N+1 query problem occurs when an application first retrieves a collection of records and then executes additional database queries separately for each record to retrieve its related data.

For example, retrieving multiple bands and then executing a separate query for each band's media, songs, and packages can result in a large number of unnecessary database round trips.

This can negatively affect database performance as the number of returned records increases.

### Implemented Mitigation: Batched Relation Loading

The Bands endpoint uses TypeORM's batched relation loading strategy to reduce the risk of N+1 query patterns.

Instead of executing separate relation queries for every individual band, TypeORM retrieves related records in batches using SQL `IN (...)` conditions.

This allows related data for multiple bands to be loaded through grouped database queries.

The approach reduces repeated per-record database queries and avoids the typical N+1 loading pattern for these relations.

### Observed SQL Behavior

During local SQL logging, the relation loading strategy produced:

- 1 authentication query.
- 1 base Bands query.
- 11 additional relation-loading and relation-mapping queries.

**Total observed SELECT statements: 13.**

The relation queries used batched loading for the returned bands rather than issuing a separate query for every individual band.

These observations confirm that relation data was loaded in batches in the tested request.

### Benefits and Trade-offs

- Reduces the risk of N+1 query patterns.
- Avoids building one potentially large joined result across multiple one-to-many relations.
- Loads related records in batches.
- Separates relation loading into more manageable queries.
- The observed single-request response time improved in the local measurements.

This strategy increases the number of SQL statements compared with a single joined query, so it should not be considered universally faster. Its effectiveness depends on the database, data volume, indexes, and relation structure.

## 5. Database Index Optimization

### Overview

Database indexes were reviewed and added or optimized to improve lookup and filtering operations on frequently queried tables.

The work included indexes for user lookups, booking retrieval, payment history, and other frequently accessed relationships.

### Implemented Indexes

| Table | Index | Purpose |
|---|---|---|
| `users` | Unique index on `phone` | Supports phone-based user lookup and uniqueness |
| `users` | `IDX_users_role_id` | Supports filtering and lookup by role |
| `bookings` | `IDX_bookings_user_id_created_at` | Supports retrieving a user's bookings ordered by creation date |
| `bookings` | `IDX_bookings_band_id_event_date` | Supports filtering bookings by band and event date |
| `bookings` | `IDX_bookings_status_id` | Supports filtering bookings by status |
| `payments` | `IDX_payments_booking_id_created_at` | Supports retrieving payment records for a booking by creation date |
| `bands` | Unique index on `name` | Enforces unique band names and supports name lookup |
| `bands` | `IDX_bands_created_at` | Supports ordering bands by creation date |
| `band_media` | `idx_band_media_band_id` | Supports retrieving media belonging to a band |
| `band_packages` | `IDX_band_packages_band_id` | Supports retrieving packages belonging to a band |
| `songs` | `IDX_songs_band_id` | Supports retrieving songs belonging to a band |
| `songs` | `IDX_songs_user_id` | Supports lookups by user |
| `addons` | `IDX_addons_band_id` | Supports retrieving add-ons belonging to a band |
| `refresh_tokens` | `IDX_refresh_tokens_user_id` | Supports retrieving refresh tokens by user |
| `role_permissions` | `IDX_role_permissions_permission_id` | Supports permission relationship lookups |
| `event_styles` | `IDX_event_styles_theme_id` | Supports retrieving styles by theme |
| `event_performances` | `IDX_event_performances_style_id` | Supports retrieving performances by style |
| `event_types` | `UQ_event_types_name_lower` | Enforces case-insensitive uniqueness for event type names |
| `reviews` | `UQ_reviews_booking_id` | Enforces one review per booking |

Primary keys are also indexed automatically by PostgreSQL.

### Composite Index Optimization

Some single-column indexes were replaced with composite indexes to better support queries involving multiple columns.

Examples:

- The bookings index on `user_id` was replaced by `IDX_bookings_user_id_created_at`.
- The payments index on `booking_id` was replaced by `IDX_payments_booking_id_created_at`.

These composite indexes are designed to support the corresponding filtering and ordering patterns more efficiently.

### Benefits

- Improves lookup and filtering operations on indexed columns.
- Supports common relationship queries.
- Helps optimize booking and payment history retrieval.
- Enforces uniqueness constraints at the database level.
- Composite indexes support common multi-column query patterns.

Indexes also introduce storage overhead and additional work during INSERT, UPDATE, and DELETE operations. Their effectiveness depends on actual query patterns and data distribution.

## 6. Pagination and Bands Search Optimization

### Endpoint

`GET /api/v1/bands`

### Problem

Returning every band and all its related data in a single response can increase:

- Database workload.
- Response payload size.
- Network transfer time.
- Application memory usage.
- Frontend processing time.

This becomes more significant as the number of bands grows.

### Implementation

A shared pagination structure was implemented:

- `src/common/pagination/pagination-query.dto.ts`
- `src/common/pagination/paginated-result.type.ts`

The Bands endpoint uses TypeORM's `findAndCount` method to retrieve the requested page and the total number of matching records.

The query uses:

```typescript
skip: (page - 1) * limit,
take: limit,
```

The implementation also uses:

```typescript
findAndCount(...)
```

This returns the requested records together with the total matching record count.

### Pagination Parameters

| Parameter | Description | Default |
|---|---|---|
| `page` | Requested page number | 1 |
| `limit` | Maximum number of records per page | 20 |
| `search` | Optional partial band-name search | Not applied |

The shared pagination DTO also enforces a maximum limit of 100 records.

### Response Structure

The endpoint returns a paginated response:

```json
{
  "items": [],
  "total": 6,
  "page": 1,
  "limit": 1
}
```

- `items`: Records returned for the requested page.
- `total`: Total number of matching records across all pages.
- `page`: Current page number.
- `limit`: Maximum number of records requested per page.

### Search and Pagination

The Bands endpoint supports partial, case-insensitive band-name search using TypeORM `ILike`.

Search can be combined with pagination:

```http
GET /api/v1/bands?search=إيقاع&page=1&limit=2
```

The search term is trimmed and escaped before being used in the partial-match query.

The `total` field represents the total number of matching bands when search is applied, rather than the total number of all bands.

### Count Retrieval

A separate count-only endpoint is not required for the current implementation.

The frontend can retrieve the total number of bands directly from the `total` property returned by:

```http
GET /api/v1/bands?limit=1
```

This avoids introducing a separate endpoint for a count that is already available in the paginated response.

### Validation Results

The pagination implementation was built and tested successfully.

| Test | Expected Behavior | Result |
|---|---|---|
| `page=1&limit=2` | Returns two records and total count | Passed |
| `page=2&limit=2` | Returns the next page without repeating the first page | Passed |
| `search=إيقاع&page=1&limit=2` | Combines search and pagination | Passed |
| `page=999&limit=2` | Returns an empty `items` array while preserving the total count | Passed |
| `limit=1` | Returns one record and the total count | Passed |

The latest verified response returned:

- `total`: 6 bands.
- `page`: 1.
- `limit`: 1.
- `items`: 1 band.

### Benefits

- Limits the number of records retrieved and returned per request.
- Reduces response payload size for paginated requests.
- Supports scalable list retrieval as the number of bands increases.
- Allows the frontend to implement page navigation.
- Supports search and pagination together.
- Provides the total matching record count without a separate count endpoint.

Pagination reduces the amount of data returned to the client, but it does not eliminate the cost of loading all requested relations for the records on the current page. Its performance impact should be measured under larger datasets.

## 7. Load Testing with k6

### Test Environment

- Tool: k6 v2.3.0
- Target: `GET /api/v1/bands`
- Environment: Local development server
- Authentication: Admin JWT access token
- Test duration: 30 seconds per scenario
- Virtual users: 10, 25, 50, and 100
- Request interval: 1-second sleep after each request

### Acceptance Thresholds

The following thresholds were configured:

| Metric | Threshold |
|---|---|
| HTTP request failure rate | Less than 1% |
| HTTP response duration P95 | Less than 1000 ms |

Every request was also checked for HTTP status 200.

### Results

| Metric | 10 VUs | 25 VUs | 50 VUs | 100 VUs |
|---|---:|---:|---:|---:|
| Total requests | 290 | 725 | 1450 | 2914 |
| Requests/sec | 9.58 | 23.88 | 47.46 | 93.99 |
| Average response | 41.58 ms | 43.65 ms | 48.24 ms | 43.88 ms |
| Median response | 41.07 ms | 35.37 ms | 35.80 ms | 22.12 ms |
| P90 | 61.53 ms | 88.83 ms | 83.61 ms | 58.59 ms |
| P95 | 65.26 ms | 98.90 ms | 101.52 ms | 87.14 ms |
| Maximum response | 115.89 ms | 162.29 ms | 428.06 ms | 817.41 ms |
| Failed requests | 0 | 0 | 0 | 0 |

### Results Analysis

All four load test scenarios passed the configured thresholds.

Key observations:

- All requests returned HTTP 200.
- No failed HTTP requests were recorded.
- The API handled up to 100 configured virtual users during the 30-second test.
- The highest observed throughput was approximately 93.99 requests per second.
- Average response time remained below 50 ms in all four scenarios.
- P95 remained below 102 ms in all four scenarios.
- The maximum response time increased to 817.41 ms in the 100-VU scenario, indicating that occasional slower responses can occur under higher load.

The results indicate stable behavior for this endpoint under the tested local workload.

**Important:** These load test results were collected before the latest pagination implementation. They should not be presented as a benchmark of the new paginated endpoint.

## 8. Additional Response-Time Observation

Before and after changing the Bands relation loading strategy, individual local requests were measured.

| Measurement | Response Time |
|---|---:|
| Before relation loading change | 121.86 ms |
| After relation loading change | 47.67 ms |

Three subsequent requests after the change returned:

- 29.51 ms
- 17.20 ms
- 13.49 ms

These are individual local observations, not a controlled benchmark.

They should not be interpreted as a guaranteed percentage improvement or as a direct comparison with the k6 load tests.

## 9. Limitations

The results must be interpreted within the scope of the test environment.

- Tests were executed against a local development server.
- The original k6 load tests covered the Bands GET endpoint before the latest pagination implementation.
- Each k6 scenario lasted 30 seconds.
- The tests used a fixed number of virtual users rather than a gradual ramp-up profile.
- The script includes a one-second sleep between iterations.
- CPU, memory, PostgreSQL resource usage, and Redis resource usage were not independently profiled during these tests.
- Pagination functionality was verified, but a separate before-and-after load benchmark for pagination has not yet been recorded.
- The performance impact of the newly added indexes has not been quantified through controlled query benchmarks.
- Results may differ in a production environment with different infrastructure, network latency, database size, and traffic patterns.
- The relation loading observations reflect the tested dataset and request, rather than a universal query count for every possible dataset.

Therefore, these results do not establish production capacity or a maximum supported number of real users.

## 10. Conclusion

The implemented optimizations address database access patterns, repeated data retrieval, application-level processing complexity, and the amount of data returned by list endpoints.

The work includes:

- Redis Cache-Aside caching for frequently accessed event customization data.
- Map-based grouping to reduce JavaScript processing complexity from O(T × S) to O(T + S).
- TypeORM batched relation loading to reduce the risk of N+1 query patterns.
- Database indexes, including composite indexes, to support common filtering, lookup, and ordering operations.
- Pagination using TypeORM `findAndCount` to limit the number of records returned per request.
- Partial, case-insensitive search combined with pagination for the Bands endpoint.
- Total matching record count returned through the paginated response.
- SQL query logging to inspect database access behavior.
- k6 load testing to evaluate endpoint reliability and response times under concurrent workloads.

The original k6 tests demonstrated that the Bands endpoint successfully handled the tested workloads of 10, 25, 50, and 100 virtual users, with no failed requests and P95 response times below the configured 1000 ms threshold.

The pagination implementation was also verified through functional API tests, including page navigation, combined search and pagination, empty pages, and total count retrieval.

Together, these changes provide a stronger foundation for scalable data retrieval and future performance monitoring of the 3a Al Daa backend.