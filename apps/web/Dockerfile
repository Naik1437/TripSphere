FROM node:24-alpine
WORKDIR /app
COPY apps/web/package*.json ./
RUN npm ci
COPY apps/web/ .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
USER node
CMD ["npm","start"]
