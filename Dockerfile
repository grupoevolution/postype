FROM node:24-slim

# timezone Brasilia para todo o container (logs, datetime nativo, SQLite 'localtime')
RUN apt-get update && apt-get install -y --no-install-recommends tzdata \
    && ln -fs /usr/share/zoneinfo/America/Sao_Paulo /etc/localtime \
    && dpkg-reconfigure -f noninteractive tzdata \
    && rm -rf /var/lib/apt/lists/*
ENV TZ=America/Sao_Paulo

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .

ENV DATA_DIR=/app/data
EXPOSE 3000
CMD ["node", "server.js"]
