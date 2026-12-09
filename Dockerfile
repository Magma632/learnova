FROM node:22-alpine AS web-build
WORKDIR /app
COPY client/package.json client/package-lock.json* ./client/
RUN cd client && npm install
COPY client ./client
RUN cd client && npm run build

FROM node:22-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json* ./server/
RUN cd server && npm install --omit=dev
COPY server ./server
COPY --from=web-build /app/client/dist ./client/dist
ENV NODE_ENV=production
EXPOSE 4000
CMD ["npm", "start", "--prefix", "server"]

