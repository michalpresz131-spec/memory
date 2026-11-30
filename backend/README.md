# Leaderboard API

The API runs as an AWS Lambda function behind an API Gateway HTTP API and stores scores in Turso.

## Create the Turso database

Create a database in Turso, then run `schema.sql` against it with the Turso CLI:

```powershell
Get-Content .\schema.sql -Raw | turso db shell my-memory-db
```

Create a database authentication token and note the database URL:

```powershell
turso db show my-memory-db --url
turso db tokens create my-memory-db
```

## Deploy to AWS

Install the AWS SAM CLI and configure AWS credentials for the account and region where you want the API. From this directory, build and deploy:

```powershell
sam build
sam deploy --guided
```

When prompted, provide the Turso database URL and auth token. The token is a `NoEcho` CloudFormation parameter. Choose not to save guided deployment values to `samconfig.toml`, since it can contain the token. `samconfig.toml` is ignored by this directory's `.gitignore` as an extra safeguard. For `AllowedOrigin`, use the exact origin serving the site (for example `https://your-account.github.io`) or `*` for a public static site; the API does not use cookies or credentials.

After deployment, copy the `ApiUrl` output into the root `api-config.js` as `window.MEMORY_API_URL`. The API implements `GET /api/leaderboard` and `POST /api/scores`.

## Run tests

```powershell
npm test
```
