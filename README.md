# Apple Price List API

Simple Node.js API with Swagger to search Apple price list by Part Number.

## Run locally

```bash
npm install
npm start
# Swagger UI: http://localhost:3000/docs
# OpenAPI JSON: http://localhost:3000/docs/openapi.json
```

Optional env vars:
- `PORT` (default 3000)
- `PRICELIST_JSON_PATH` absolute/relative path to a JSON price list. If not set, the app auto-picks the newest `.json` under `pricelist/json`.

## Docker

Build image:
```bash
docker build -t apple-pricelist-api .
```

Run (mount local price data read-only recommended):
```bash
docker run --rm -p 3000:3000 -v $PWD/pricelist:/app/pricelist:ro apple-pricelist-api
# or specify a custom file
# docker run --rm -p 3000:3000 -e PRICELIST_JSON_PATH=/data/prices.json -v $PWD/pricelist/json:/data:ro apple-pricelist-api

# If you don't mount any JSON, the API starts with an empty dataset and shows a warning.
```

## ngrok (expose public URL)
```bash
ngrok http 3000
```
Use the HTTPS forwarding URL with `/docs/openapi.json` for tools.
