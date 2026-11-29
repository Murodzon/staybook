# Сборка по разделу 18.4 дизайна: один контейнер раздаёт и сайт, и API.
# Папка migrations добавится в образ вместе с миграциями.
FROM node:24-alpine AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client ./
RUN npm run build

FROM node:24-alpine AS server
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci
COPY server ./
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=server /app/server/dist ./dist
COPY --from=client /app/client/dist ./public
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
