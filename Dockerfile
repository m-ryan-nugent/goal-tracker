FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN mkdir -p database public/uploads

EXPOSE 3000

CMD ["node", "server.js"]