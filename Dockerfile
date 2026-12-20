FROM node:22-alpine
WORKDIR /app
COPY package.json index.html ./
COPY html ./html
COPY css ./css
COPY js ./js
COPY img ./img
COPY public ./public
COPY server ./server
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm","start"]
