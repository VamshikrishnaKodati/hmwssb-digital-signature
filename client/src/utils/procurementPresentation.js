// Friendly labels for known seed records; issued publication data remains unchanged.
const seedLabels = new Map([
  ['Fictional open waterworks tender - contractor bidding practice', 'Waterworks tender - contractor bidding'],
  ['Fictional verified estimate-to-bill walkthrough', 'Water distribution network renewal'],
  ['Practice water distribution renewal - fictional walkthrough', 'Water distribution renewal'],
  ['Fictional Verified Workflow Contractor', 'Waterworks Contractor'],
  ['Fictional Waterworks Training Company', 'Waterworks Company'],
])

export function procurementLabel(value) {
  if (typeof value !== 'string') return value
  return seedLabels.get(value) || value.replace(/^Practice (Corporation|Zone|Division|Circle|Ward) ([0-9]+)$/, '$1 $2')
}
