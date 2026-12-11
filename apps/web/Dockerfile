FROM node:25-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json next.config.mjs ./
COPY src ./src
COPY public ./public
ARG SHOLIT_SITE_URL
ENV SHOLIT_SITE_URL=$SHOLIT_SITE_URL
RUN mkdir -p public && npm run build

FROM node:25-slim
WORKDIR /app
ENV NODE_ENV=production
ARG SHOLIT_SITE_URL
ENV SHOLIT_SITE_URL=$SHOLIT_SITE_URL
COPY --from=build /app ./
# The build runs as root; let the runtime user write Next.js page and image caches.
RUN mkdir -p .next/cache && chown -R node:node .next/cache
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
