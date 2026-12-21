FROM node:22-alpine

WORKDIR /app/server

COPY package*.json ./

RUN npm ci --omit=dev

COPY . .

EXPOSE 4000

CMD ["npm", "start"]
