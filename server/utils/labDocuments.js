const PDFDocument=require('pdfkit');
const ExcelJS=require('exceljs');
const {NOTICE}=require('../services/procurementLab');

function practicePDF(title, reference, data) {
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({margin:45,size:'A4'}),parts=[];
    doc.on('data',part=>parts.push(part));doc.on('end',()=>resolve(Buffer.concat(parts)));doc.on('error',reject);
    doc.on('pageAdded',()=>{doc.font('Helvetica').fontSize(9).fillColor('#526779').text('UNOFFICIAL / NON-BINDING / SYNTHETIC DATA ONLY').moveDown();doc.fontSize(11).fillColor('#142C40');});
    doc.fillColor('#102A46').fontSize(20).text('WMS Procurement Lab');
    doc.fontSize(10).fillColor('#526779').text(NOTICE).text('UNOFFICIAL / NON-BINDING / SYNTHETIC DATA ONLY');
    doc.moveDown().fontSize(16).fillColor('#142C40').text(title);
    doc.fontSize(11).text(`Practice reference: ${reference}`).moveDown();
    for(const [key,value] of Object.entries(data)) {
      if(value==null||typeof value==='object')continue;
      doc.font('Helvetica-Bold').text(key.replace(/([a-z])([A-Z])/g,'$1 $2'));
      doc.font('Helvetica').text(String(value),{width:500}).moveDown(.5);
    }
    doc.moveDown().fontSize(9).text('This document is a training record. It is not a government notice, legal award, payment instrument or valid digital signature.');
    doc.end();
  });
}
async function practiceBOQ(reference,rows) {
  const workbook=new ExcelJS.Workbook();const sheet=workbook.addWorksheet('Practice BOQ');
  sheet.addRow(['WMS Procurement Lab - UNOFFICIAL / NON-BINDING']);sheet.addRow([NOTICE]);sheet.addRow([reference]);
  sheet.addRow(['Item','Description','Unit','Quantity','Estimate rate (INR)','Estimate amount (INR)']);
  for(const row of rows)sheet.addRow([row.ItemCode,row.Description,row.Unit,Number(row.Qty),Number(row.Rate),Number(row.Amount)]);
  sheet.columns=[{width:18},{width:65},{width:12},{width:16},{width:24},{width:24}];
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
module.exports={practicePDF,practiceBOQ};
