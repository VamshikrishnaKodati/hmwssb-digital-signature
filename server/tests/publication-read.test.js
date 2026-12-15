const {test}=require('node:test');
const assert=require('node:assert/strict');
const {publicDTO,listQuery}=require('../services/publicationRead');

test('public projection excludes account, financial and storage fields even if added to stored data',()=>{
  const p={PublicationID:'example',Version:1,Status:'Published',OpensAt:'2026-12-01T00:00:00Z',ClosesAt:'2026-12-02T00:00:00Z',
    Snapshot:{reference:'REF',title:'Waterworks',companyName:'PRIVATE',financialOffer:'999',storageKey:'PRIVATE'},TokenHash:'PRIVATE',FinancialAmount:'999'};
  const dto=publicDTO(p,'2026-12-01T12:00:00Z');
  assert.equal(dto.title,'Waterworks');assert.equal(dto.state,'open');
  for(const key of ['companyName','financialOffer','storageKey','TokenHash','FinancialAmount','Snapshot'])assert.equal(Object.hasOwn(dto,key),false);
  assert.equal(publicDTO(p,p.OpensAt).state,'open');
  assert.equal(publicDTO(p,p.ClosesAt).state,'closed');
  assert.equal(publicDTO(p,'2026-11-30T23:59:59Z').state,'upcoming');
  assert.equal(publicDTO({...p,Status:'Closed'},'2026-12-01T12:00:00Z').state,'closed');
});

test('public pagination rejects unsafe offsets, invalid windows and oversized search',()=>{
  for(const query of [{page:0},{page:-1},{page:'x'},{page:1.5},{page:Number.MAX_SAFE_INTEGER},{state:'Awarded'},{search:'x'.repeat(201)}])
    assert.throws(()=>listQuery(query),error=>error.status===400);
  assert.deepEqual(listQuery({page:'2',search:' water ',state:'open'}),{page:2,pageSize:20,search:'water',state:'open'});
});
