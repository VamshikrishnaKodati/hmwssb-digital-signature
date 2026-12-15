const STAGES = [
  ['AWARD', 'Award Approved', 'award', 'tender.award'],
  ['LOA', 'LOA Issued', 'loa', 'tender.workOrder'],
  ['WORK_ORDER', 'Work Order Issued', 'work-order', 'tender.workOrder'],
  ['AGREEMENT', 'Agreement Executed', 'agreement', 'tender.agreement'],
  ['ASSIGN_ENGINEER', 'Site Engineer Assignment', 'assign-engineer', 'agency.select'],
  ['COMMENCE', 'Work Commencement', 'commence', 'work.start'],
];

function contractTimeline(publication, history, user) {
  const l1 = history.length > 0 || publication.Status === 'L1Identified';
  let precedingComplete = l1;
  return [{ key: 'L1', label: 'L1 Identified', state: l1 ? 'completed' : 'current', prerequisite: l1 ? null : 'Complete qualified financial evaluation and identify L1' }, ...STAGES.map(([key, label, action, permission], i) => {
    const event = history.find(e => e.Stage === key);
    const prerequisite = i === 0 ? 'L1 Identified' : STAGES[i - 1][1];
    const permittedRole = action === 'commence' ? user.Designation === 'SiteEngineer' && history.some(e => e.Stage === 'ASSIGN_ENGINEER' && e.Data.engineerId === user.UserID) : user.Designation === 'DirectorOfAdministration';
    const available = !event && precedingComplete && permittedRole && user.Permissions?.includes(permission);
    const item = { key, label, action, state: event ? 'completed' : precedingComplete ? 'current' : i === history.length + 1 ? 'pending' : 'blocked', available: Boolean(available), prerequisite,
      reason: event ? 'Already recorded' : !precedingComplete ? `Complete ${prerequisite} first` : !permittedRole ? action === 'commence' ? 'Only the assigned Site Engineer may commence work' : 'Requires the authorized Director of Administration' : !user.Permissions?.includes(permission) ? `Requires existing ${permission} permission` : null,
      event: event ? { actorId: event.ActorID, at: event.OccurredAt, reference: event.Reference } : null };
    precedingComplete = precedingComplete && Boolean(event);
    return item;
  })];
}
module.exports = { STAGES, contractTimeline };
