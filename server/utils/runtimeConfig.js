function productionErrors(env=process.env) {
  if(env.NODE_ENV!=='production')return [];
  const errors=[];
  for(const key of ['DATABASE_URL','JWT_SECRET','CORS_ORIGINS','SMTP_HOST','SMTP_USER','SMTP_PASS','SMTP_FROM'])if(!env[key]?.trim())errors.push(`${key} is required`);
  if(env.JWT_SECRET&&(env.JWT_SECRET.length<32||/^(hmwssb-jwt-secret|change-this|password|postgres)/i.test(env.JWT_SECRET)))errors.push('JWT_SECRET must be a strong deployment-specific value of at least 32 characters');
  if(env.PROCUREMENT_LAB_ENABLED==='true')errors.push('The synthetic procurement environment cannot run in production');
  if(env.DATABASE_URL){try{const url=new URL(env.DATABASE_URL);if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||url.pathname.length<2)throw Error();}catch{errors.push('DATABASE_URL must be a PostgreSQL connection URL');}}
  if(env.SMTP_PORT&&(!/^\d+$/.test(env.SMTP_PORT)||Number(env.SMTP_PORT)<1||Number(env.SMTP_PORT)>65535))errors.push('SMTP_PORT must be a valid TCP port');
  for(const origin of (env.CORS_ORIGINS||'').split(',').filter(Boolean)){
    try{const url=new URL(origin.trim());if(url.protocol!=='https:'||url.origin!==origin.trim()||url.username||url.password)throw Error();}
    catch{errors.push('CORS_ORIGINS must contain explicit HTTPS origins');}
  }
  if(env.TRUST_PROXY&&!/^\d+$/.test(env.TRUST_PROXY))errors.push('TRUST_PROXY must be an explicit trusted proxy hop count');
  return errors;
}
function assertProductionConfig(env=process.env) {
  const errors=productionErrors(env);
  if(errors.length)throw new Error('Production configuration invalid: '+errors.join('; '));
}
module.exports={productionErrors,assertProductionConfig};
