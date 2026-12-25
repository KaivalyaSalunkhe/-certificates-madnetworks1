# MAD Networks Certificate System (React + Node.js)

`src/` React screens, `server/` Express API and SQLite database. Needs Node 20.19+ (use an LTS version).

## Run on your computer
    npm install
    cp .env.example .env    # set ADMIN_PASSWORD, BASE_URL=http://localhost:5173, TRUST_PROXY=
    npm run server          # terminal 1
    npm run dev             # terminal 2, open http://localhost:5173/admin

## Go live (VPS or any Node.js hosting)
1. In your domain's DNS, point `certificate.madnetworks.in` to the server.
2. Upload the project (without node_modules), then: `npm install`, create `.env`, `npm run build`, `npm start`.
3. Keep it running: `npm i -g pm2 && pm2 start server/index.js --name certificates && pm2 save && pm2 startup`
4. Nginx in front, then HTTPS with `certbot --nginx -d certificate.madnetworks.in` (login needs HTTPS):

        server {
          server_name certificate.madnetworks.in;
          location / {
            proxy_pass http://127.0.0.1:4000;
            proxy_set_header Host $host;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
          }
        }

Admin: https://certificate.madnetworks.in/admin

## Optional
Put `logo.png` and `signature.png` in `public/`, then `npm run build` and restart.

## Backup
The `data/` folder holds every certificate. Back it up, and never delete it when updating.

## LinkedIn
Sharing works only on the live https site, because LinkedIn cannot open localhost.
If an old preview shows, refresh it at https://www.linkedin.com/post-inspector/

## Netlify demo (sample certificates only, no admin)
The full app needs a Node server and cannot run on Netlify. For a demo:
1. Edit the sample certificates in `src/demoData.js`.
2. Push the project to GitHub, then Netlify > Add new site > Import from Git. Netlify reads `netlify.toml` and builds with `npm run build:demo`.
3. Sample links look like https://YOUR-SITE.netlify.app/MN-DEMO2026AB
Test locally: `URL=http://localhost:8888 npm run build:demo`
