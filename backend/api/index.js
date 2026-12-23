// Entry point when the API runs on Vercel: one serverless function serving the Express app.
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';

let ready; // reused while the function instance stays warm

export default async function handler(req, res) {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set');
    ready ||= connectDB();
    await ready;
  } catch (err) {
    ready = undefined; // try again on the next request
    console.error(err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ code: 'SERVICE_UNAVAILABLE' }));
  }
  return app(req, res);
}
