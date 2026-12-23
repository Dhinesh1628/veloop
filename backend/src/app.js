import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import giveawayRoutes from './routes/giveawayRoutes.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();

// Behind a proxy (Render), req.ip is the proxy's address unless we trust one hop.
// The fraud check and rate limits need the visitor's real IP.
if (process.env.TRUST_PROXY) {
  const raw = process.env.TRUST_PROXY.trim().toLowerCase();
  if (raw === 'true') {
    app.set('trust proxy', 1);
  } else {
    const hops = Number(raw);
    if (Number.isFinite(hops) && hops > 0) app.set('trust proxy', hops);
  }
}

app.use(helmet());
// only the frontend's own address, not every site
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',');
app.use(cors({ origin: allowedOrigins, allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Device-Id'] }));
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', giveawayRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
