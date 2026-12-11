import 'dotenv/config';
import http from 'node:http';
import { createApp } from './app.js';
import { dataStore } from './db/dataStore.js';
import { createSocketServer } from './socket/registerSocketHandlers.js';
const PORT = Number(process.env.PORT ?? 4000);
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';
void dataStore.connect(process.env.MONGODB_URI);
const app = createApp({ clientUrl: CLIENT_URL });
const httpServer = http.createServer(app);
const { io, cleanup } = createSocketServer(httpServer, { clientUrl: CLIENT_URL });
httpServer.listen(PORT, () => {
    console.info(`[server] listening on http://localhost:${PORT}`);
});
function shutdown(signal) {
    console.info(`[server] received ${signal}, shutting down...`);
    cleanup();
    io.close(() => {
        httpServer.close(() => {
            process.exit(0);
        });
    });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
