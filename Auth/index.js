require('dotenv').config();

const express = require('express');
const fs = require('fs');
const http = require('http');
const https = require('https');
const path = require('path');
const passport = require('passport');
require('./passport');

const app = express();
const session = require('express-session');
const userRoutes = require('./routes/userRoute');

const host = process.env.HOST || 'localhost';
const port = Number(process.env.PORT);
const baseUrl = process.env.BASE_URL || `https://${host}:${port}`;
const enableHttps = process.env.ENABLE_HTTPS !== 'false';
const enableHttpRedirect = process.env.ENABLE_HTTP_REDIRECT !== 'false';
const httpRedirectPort = Number(process.env.HTTP_REDIRECT_PORT);
const sessionSecret = process.env.SESSION_SECRET || 'change-me';
const projectRoot = process.cwd();

app.use(session({
    resave: false,
    saveUninitialized: false,
    secret: sessionSecret
}));

app.use(express.urlencoded({ extended: false }));
app.use(passport.initialize());
app.use(passport.session());

app.set('view engine', 'ejs');

app.get('/style.css', (req, res) => {
    res.sendFile(path.join(projectRoot, 'style.css'));
});

app.get('/script.js', (req, res) => {
    res.sendFile(path.join(projectRoot, 'script.js'));
});

app.use('/svg', express.static(path.join(projectRoot, 'svg')));
app.use('/', userRoutes);

if (enableHttps) {
    const pfxPath = path.resolve(process.cwd(), process.env.SSL_PFX_PATH || './certs/localhost-dev.pfx');
    const pfxPassphrase = process.env.SSL_PFX_PASSPHRASE;

    if (!fs.existsSync(pfxPath)) {
        throw new Error(`Missing SSL certificate file at ${pfxPath}`);
    }

    https.createServer({
        pfx: fs.readFileSync(pfxPath),
        passphrase: pfxPassphrase
    }, app).listen(port, host, () => {
        console.log(`HTTPS server running on ${baseUrl}`);
    });

    if (enableHttpRedirect) {
        const redirectServer = http.createServer((req, res) => {
            const redirectUrl = new URL(req.url, baseUrl);
            res.writeHead(302, { Location: redirectUrl.toString() });
            res.end();
        });

        redirectServer.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.warn(
                    `HTTP redirect port ${httpRedirectPort} is already in use. HTTPS app is still running on ${baseUrl}.`
                );
                return;
            }

            throw error;
        });

        redirectServer.listen(httpRedirectPort, '127.0.0.1', () => {
            console.log(`HTTP redirect server running on http://127.0.0.1:${httpRedirectPort}`);
        });
    }
} else {
    app.listen(port, host, () => {
        console.log(`Server running on http://${host}:${port}`);
    });
}
