FROM node:24-trixie-slim@sha256:83079001d4ca6bf276035aa1c7b819b9542fc87a858a4fdc52ccc014bbf92143
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
RUN apt-get update && apt-get upgrade -y && apt-get clean && rm -rf /var/lib/apt/lists/* && npm uninstall -g npm
COPY --chown=node:node . .
RUN install -d -o node -g node /app/uploads /app/.mail
USER node
ENV NODE_ENV=production HOST=0.0.0.0
CMD ["node","server.js"]
