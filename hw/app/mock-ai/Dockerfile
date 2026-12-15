FROM node:22-bookworm-slim
WORKDIR /app
COPY server.js ./
ENV PORT=8101 MOCK_DELAY_MS=200 TZ=Asia/Bangkok
USER node
EXPOSE 8101 8201
CMD ["node", "server.js"]
