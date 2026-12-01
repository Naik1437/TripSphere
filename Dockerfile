FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY services/api services/api
COPY db db
USER node
CMD ["node","services/api/server.mjs"]
