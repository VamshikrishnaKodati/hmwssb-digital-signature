const { estimateScopeConds } = require('../services/locationScope');
const { validateFilters } = require('./analyticsMetrics');

async function reportFilters(user, query = {}, initial = [], initialParams = []) {
  const filters = validateFilters(query);
  const conditions = [...initial];
  const params = [...initialParams];
  const bind = value => { params.push(value); return `$${params.length}`; };
  const scope = await estimateScopeConds(user, 'eh', params.length + 1);
  conditions.push(...scope.conds);
  params.push(...scope.params);
  if (filters.financialYear) conditions.push(`eh."FinancialYear" = ${bind(filters.financialYear)}`);
  if (filters.status) conditions.push(`eh."Status" = ${bind(filters.status)}`);
  for (const [key, column] of Object.entries({ regionId: 'RegionID', zoneId: 'ZoneID', divisionId: 'DivisionID', circleId: 'CircleID', wardId: 'WardID' })) if (filters[key]) conditions.push(`eh."${column}" = ${bind(filters[key])}`);
  const dates = [];
  const dateColumn = filters.dateBasis === 'created' ? 'eh."CreatedDate"' : 'df."DateTime"';
  if (filters.dateFrom) dates.push(`${dateColumn} >= ${bind(filters.dateFrom)}::date`);
  if (filters.dateTo) dates.push(`${dateColumn} < (${bind(filters.dateTo)}::date + INTERVAL '1 day')`);
  if (dates.length) conditions.push(filters.dateBasis === 'created' ? dates.join(' AND ') : `EXISTS (SELECT 1 FROM "Workflow" df WHERE df."EstimateID"=eh."EstimateID" AND df."Action"='${filters.dateBasis === 'submitted' ? 'Submit' : 'FinalApprove'}' AND ${dates.join(' AND ')})`);
  return { where: conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '', params, filters };
}

module.exports = { reportFilters };
