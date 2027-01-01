# The whole studio, with the video tools the clip studio needs.
#   docker build -t clips . && docker run -p 3000:3000 -e CLIPS_PASSWORD=... -v clips:/data clips

FROM node:22-trixie-slim AS build
WORKDIR /app
RUN npm install -g pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && pnpm prune --prod

FROM node:22-trixie-slim
# Noto covers the scripts captions are written in, from Arabic to Japanese.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg python3-venv ca-certificates util-linux fontconfig \
      fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji \
      fonts-montserrat fonts-bebas-neue \
 && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/yt-dlp \
 && /opt/yt-dlp/bin/pip install --no-cache-dir "yt-dlp[default]" \
 && chown -R node:node /opt/yt-dlp
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json /app/next.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next ./.next
COPY scripts/server.sh /usr/local/bin/studio
ENV NODE_ENV=production CLIPS_DATA_DIR=/data YTDLP_PATH=/opt/yt-dlp/bin/yt-dlp PORT=3000
EXPOSE 3000
CMD ["sh", "/usr/local/bin/studio"]
