const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const estimateRoutes = require('./routes/estimates');
const workflowRoutes = require('./routes/workflow');
const notificationRoutes = require('./routes/notifications');
const reportRoutes = require('./routes/reports');
const lookupsRoutes = require('./routes/lookups');
const exportsRoutes = require('./routes/exports');
const tenderRoutes = require('./routes/tender');
const bidsRoutes = require('./routes/bids');
const agencyRoutes = require('./routes/agency');
const billingRoutes = require('./routes/billing');
const financeRoutes = require('./routes/finance');
const progressRoutes = require('./routes/progress');
const measurementRoutes = require('./routes/measurement');
const dashboardRoutes = require('./routes/dashboard');
const usersRoutes = require('./routes/users');
const auditRoutes = require('./routes/audit');
const deletedEstimateRoutes = require('./routes/deletedEstimates');
const estimateDocumentRoutes = require('./routes/estimateDocuments');
const roleRoutes = require('./routes/roles');
const progressPhotoRoutes = require('./routes/progressPhotos');
const loaRoutes = require('./routes/loa');
const procurementLab = require('./routes/procurementLab');

const app = express();
app.disable('x-powered-by');
if (/^\d+$/.test(process.env.TRUST_PROXY || '')) app.set('trust proxy', Number(process.env.TRUST_PROXY));
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','same-origin');
  next();
});

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(s => s.trim());
// Vite uses the next port when another local frontend already occupies 5173.
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.push('http://localhost:5174', 'http://127.0.0.1:5174');
}

// Single response convention enforced at the API boundary:
//   success -> { success: true, data }
//   failure -> { success: false, error: { code, message } }
const ERROR_CODES = { 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 422: 'UNPROCESSABLE_ENTITY', 429: 'TOO_MANY_REQUESTS' };
app.use((req, res, next) => {
  const send = res.json.bind(res);
  res.json = (body) => {
    const isError = body && typeof body === 'object' && (body.success === false || 'error' in body);
    if (!isError) return send({ success: true, data: body });
    const e = body.error && typeof body.error === 'object' ? body.error : {};
    const message = typeof body.error === 'string' ? body.error : e.message || body.message || 'Request failed';
    const extra = { ...body };
    delete extra.error;
    delete extra.message;
    delete extra.success;
    delete extra.code;
    return send({ success: false, error: { code: e.code || body.code || ERROR_CODES[res.statusCode] || 'ERROR', message, ...extra } });
  };
  next();
});

app.use(cors({ origin: (origin, cb) => { if (!origin || allowedOrigins.includes(origin)) cb(null, true); else cb(Object.assign(new Error('Origin is not permitted'),{status:403})); }, credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(morgan('dev'));
app.use('/api/auth', authRoutes);
app.use('/api/public', procurementLab.publicRouter);
app.use('/api/contractor', procurementLab.contractor);
app.use('/api/lab', procurementLab.staff);
app.use('/api/items', itemRoutes);
app.use('/api/estimates', estimateRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/lookups', lookupsRoutes);
app.use('/api/exports', exportsRoutes);
app.use('/api/tender', tenderRoutes);
app.use('/api/bids', bidsRoutes);
app.use('/api/agency', agencyRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/measurement', measurementRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/deleted-estimates', deletedEstimateRoutes);
app.use('/api/estimate-documents', estimateDocumentRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/progress-photos', progressPhotoRoutes);
app.use('/api/loa', loaRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.get('/api/health/live',(req,res)=>res.json({status:'ok'}));
app.get('/api/health/ready',async(req,res)=>{
  if(app.locals.draining)return res.status(503).json({error:'Service is draining'});
  try{await require('./config/db').query('SELECT 1');res.json({status:'ready'});}
  catch{res.status(503).json({error:'Database is unavailable'});}
});
app.get('/api/procurement/capabilities',(req,res)=>res.json({mode:'independent',officialIntegration:false,contractorRegistration:false,contractorReview:false,externalBidding:false}));
app.use('/api',(req,res)=>res.status(404).json({error:'API route not found'}));

// SLA checker started from server.js, not here (app.js is imported by tests)

app.use((err, req, res, next) => {
  if(Number.isInteger(err.status)&&err.status>=400&&err.status<500)
    return res.status(err.status).json({error:err.status===413?'Request exceeds the permitted size':err.status===400?'Invalid request body':err.message});
  // Full stack in the server log for debugging; keep the client payload simple
  // and free of internal details outside development.
  console.error('Unhandled error:', err && err.stack ? err.stack : err);
  const payload = { error: 'Internal server error' };
  if (process.env.NODE_ENV !== 'production') payload.details = err && err.message;
  res.status(500).json(payload);
});

module.exports = app;
