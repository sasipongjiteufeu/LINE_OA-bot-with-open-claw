FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci

ARG VITE_API_URL=https://lineoa.ngrok.dev
ENV VITE_API_URL=$VITE_API_URL

COPY . .
EXPOSE 5173
CMD ["npm","run","dev","--","--host","0.0.0.0","--port","5173"]
