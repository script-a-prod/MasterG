FROM node:20-alpine
WORKDIR /app

# Install build dependencies for better-sqlite3
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci

COPY . .

# Build for production
RUN npm run build   

# Expose port and start
EXPOSE 3000
CMD ["npm", "start"]
