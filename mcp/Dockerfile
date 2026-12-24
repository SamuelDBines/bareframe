# syntax=docker/dockerfile:1

FROM node:20-bookworm-slim AS build
WORKDIR /repo

COPY dist/manifest.json dist/tokens.json ./dist/
COPY themes ./themes
COPY docs ./docs
COPY prototype/src/components/library/generated-props.json ./prototype/src/components/library/generated-props.json
COPY prototype/src/components/library/registry.tsx ./prototype/src/components/library/registry.tsx
COPY prototype/src/docs/examples ./prototype/src/docs/examples
COPY packages/react/README.md ./packages/react/README.md
COPY packages/react/src/styles/bareframe-ui.css ./packages/react/src/styles/bareframe-ui.css
COPY package.json ./package.json

COPY mcp/package.json mcp/package-lock.json ./mcp/
COPY packages/design-handoff/package.json packages/design-handoff/tsconfig.json ./packages/design-handoff/
COPY packages/design-handoff/src ./packages/design-handoff/src
WORKDIR /repo/packages/design-handoff
RUN npm install && npm run build
COPY packages/designer-core/package.json packages/designer-core/tsconfig.json /repo/packages/designer-core/
COPY packages/designer-core/src /repo/packages/designer-core/src
WORKDIR /repo/packages/designer-core
RUN npm install && npm run build
WORKDIR /repo/mcp
RUN npm ci

COPY mcp/tsconfig.json mcp/vitest.config.ts ./ 
COPY mcp/scripts ./scripts
COPY mcp/src ./src
RUN node ./scripts/bundle-catalog.mjs && npm run build

FROM node:20-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
RUN groupadd -g 10001 bareframe && useradd -u 10001 -g 10001 -d /app bareframe

COPY --from=build /repo/packages/design-handoff /packages/design-handoff
COPY --from=build /repo/packages/designer-core /packages/designer-core
COPY mcp/package.json mcp/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /repo/mcp/dist ./dist
COPY --from=build /repo/mcp/data ./data

USER 10001:10001
EXPOSE 8080

ENV PORT=8080
ENV BAREFRAME_CATALOG_PATH=/app/data/catalog.json
ENV BAREFRAME_MCP_BASE_PATH=/mcp
ENV BAREFRAME_MCP_ALLOWED_HOSTS=bareframe.org,localhost,127.0.0.1
ENV BAREFRAME_MCP_RATE_MAX=120
ENV BAREFRAME_MCP_RATE_WINDOW_MS=60000

CMD ["node", "dist/index.js"]
