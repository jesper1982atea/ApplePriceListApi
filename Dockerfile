# syntax=docker/dockerfile:1

# Build stage (none needed for pure Node ESM app)

FROM node:20-alpine AS runtime

# Create app directory
WORKDIR /app

# Install only production deps
COPY package*.json ./
RUN npm ci --omit=dev

# Copy source
COPY src ./src
COPY pricelist ./pricelist

# Expose port
EXPOSE 3000

# Environment (override PRICELIST_JSON_PATH if needed)
ENV NODE_ENV=production

# Start
CMD ["node", "src/index.js"]
