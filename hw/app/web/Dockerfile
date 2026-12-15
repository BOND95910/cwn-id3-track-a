FROM node:22-bookworm-slim
ENV NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Bangkok UPLOAD_DIR=/data/uploads PORT=3430
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build && mkdir -p /data/uploads && chown -R node:node /data /app/.next
USER node
EXPOSE 3430
CMD ["npm", "start"]
