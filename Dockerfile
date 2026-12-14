FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-fund --no-audit --ignore-scripts
COPY --from=build /app/dist ./dist
COPY server ./server
COPY shared ./shared
ENV HOST=0.0.0.0 PORT=2567
EXPOSE 2567
USER node
CMD ["node", "--experimental-strip-types", "server/main.ts"]
