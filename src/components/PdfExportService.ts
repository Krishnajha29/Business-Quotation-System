import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DocumentData, CompanySettingsData } from '../types.ts';

export function generateQuotationPdf(
  doc: DocumentData,
  company: CompanySettingsData,
  action: 'download' | 'print' = 'download'
) {
  // Create an A4 Portrait PDF
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageHeight = pdf.internal.pageSize.height;
  const pageWidth = pdf.internal.pageSize.width;

  // Primary Colors (Steel Blue / Modern Charcoal theme)
  const primaryColor: [number, number, number] = [13, 148, 136]; // Teal-ish / Teal 600
  const darkTextColor: [number, number, number] = [31, 41, 55]; // Gray 800
  const grayTextColor: [number, number, number] = [107, 114, 128]; // Gray 500

  // Margins
  const lMargin = 15;
  const rMargin = 15;
  let y = 15;

  // Helper Header drawing routine for every page
  const drawPageHeader = (pageNo: number, totalPages: number) => {
    // Top border accent
    pdf.setFillColor(13, 148, 136);
    pdf.rect(0, 0, 210, 4, 'F');
  };

  // Setup first page header
  drawPageHeader(1, 1);
  y = 12;

  // 1. HEADER SECTION (Left: Document Type & Details, Right: Company Logo & Details)
  pdf.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(22);
  pdf.text(doc.docType === 'QUOTATION' ? 'QUOTATION' : 'TAX INVOICE', lMargin, y);
  
  pdf.setFontSize(10);
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(grayTextColor[0], grayTextColor[1], grayTextColor[2]);
  pdf.text('Subject to local jurisdiction rules.', lMargin, y + 5);

  // Print Company Details (Right-aligned)
  if (company.companyLogo) {
    try {
      // Add Company Logo if provided (Assuming base64 starting with data:image)
      pdf.addImage(company.companyLogo, 'PNG', 150, y - 4, 45, 18);
    } catch {
      console.warn("Failed to inject company logo to PDF");
    }
  }

  y += 18;

  // Line-separator
  pdf.setDrawColor(229, 231, 235);
  pdf.setLineWidth(0.4);
  pdf.line(lMargin, y, pageWidth - rMargin, y);
  y += 7;

  // Metadata block (Date, No, etc.)
  pdf.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('Document Details:', lMargin, y);
  pdf.text('Issuer Details:', 110, y);
  y += 5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(`No: ${doc.number}`, lMargin, y);
  pdf.text(company.companyName || 'Hardware & Sanitary Store', 110, y);
  y += 5;

  pdf.text(`Date: ${doc.date}`, lMargin, y);
  pdf.text(`GSTIN: ${company.gstNumber || 'N/A'}`, 110, y);
  y += 5;

  pdf.text(`Sales Person: ${doc.salesPerson || 'N/A'}`, lMargin, y);
  pdf.text(`Address: ${company.address || 'N/A'}`, 110, y, { maxWidth: 85 });
  
  // Calculate text height of address dynamically
  const addrHeight = pdf.splitTextToSize(company.address || 'N/A', 85).length * 5.2;
  y += Math.max(10, addrHeight);

  pdf.text('', lMargin, y);
  pdf.text(`Phone: ${company.mobileNumber || 'N/A'} | Email: ${company.email || 'N/A'}`, 110, y);
  y += 7;

  // Split line
  pdf.line(lMargin, y, pageWidth - rMargin, y);
  y += 7;

  // 2. CLIENT INFRASTRUCTURE (Billing & Shipping grids)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('BILL TO (Recipient):', lMargin, y);
  pdf.text('SHIP TO (Destination):', 110, y);
  y += 5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(doc.customerName, lMargin, y);
  pdf.text(doc.customerName, 110, y);
  y += 5;

  if (doc.customerGst) {
    pdf.text(`GSTIN: ${doc.customerGst}`, lMargin, y);
    y += 5;
  }

  pdf.text(doc.billingAddress || doc.customerAddress || 'N/A', lMargin, y, { maxWidth: 85 });
  pdf.text(doc.shippingAddress || doc.customerAddress || 'N/A', 110, y, { maxWidth: 85 });

  const billAddrH = pdf.splitTextToSize(doc.billingAddress || doc.customerAddress || 'N/A', 85).length * 5;
  const shipAddrH = pdf.splitTextToSize(doc.shippingAddress || doc.customerAddress || 'N/A', 85).length * 5;
  y += Math.max(billAddrH, shipAddrH) + 5;

  pdf.text(`State: ${doc.customerState || 'N/A'} | City: ${doc.customerCity || 'N/A'}`, lMargin, y);
  pdf.text(`Phone: ${doc.customerPhone || 'N/A'}`, 110, y);
  y += 10;

  // 3. TABLE GENERATION (Using jsPDF-autotable plugin)
  const tableHeaders = [['S.No.', 'Product / Service Description', 'Qty', 'Unit', 'Rate', 'Disc %', 'Amount']];
  const tableData = (doc.items || []).map((item, idx) => [
    item.serialNumber || (idx + 1),
    `${item.productName}${item.description ? '\n' + item.description : ''}`,
    item.quantity,
    'pcs', // Let's default to standard unit or extract package info
    parseFloat(item.rate || '0').toFixed(2),
    `${parseFloat(item.discountPercent || '0').toFixed(1)}%`,
    parseFloat(item.amount || '0').toFixed(2)
  ]);

  autoTable(pdf, {
    startY: y,
    head: tableHeaders,
    body: tableData,
    theme: 'striped',
    headStyles: {
      fillColor: [13, 148, 136], // Primary Steel Teal
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left'
    },
    bodyStyles: {
      textColor: darkTextColor,
      fontSize: 8.5
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 14, halign: 'right' },
      3: { cellWidth: 14, halign: 'center' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 16, halign: 'right' },
      6: { cellWidth: 24, halign: 'right' }
    },
    margin: { left: lMargin, right: rMargin },
    didDrawPage: (data: any) => {
      // Background / margins configuration
      drawPageHeader(data.pageNumber, data.pageCount);
    }
  });

  // Calculate position after table
  let finalY = (pdf as any).lastAutoTable?.finalY ? (pdf as any).lastAutoTable.finalY + 10 : y + 30;

  // Prevent overlap on new page if there isn't enough room
  if (finalY > pageHeight - 85) {
    pdf.addPage();
    drawPageHeader(2, 2);
    finalY = 20;
  }

  // Draw totals & auxiliary grids
  pdf.setDrawColor(229, 231, 235);
  pdf.setLineWidth(0.4);
  pdf.line(lMargin, finalY - 4, pageWidth - rMargin, finalY - 4);

  // 4. LOWER PART (Left: Bank details & UPI, Right: Summary list & words)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.text('Payment & Bank Accounts:', lMargin, finalY);
  pdf.text('Summary Financials:', 110, finalY);
  finalY += 6;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  
  // Custom structured bank lines parsing
  const bankDetailsArr = (company.bankDetails || '').split('\n').filter(l => !!l.trim());
  let bY = finalY;
  bankDetailsArr.forEach(line => {
    pdf.text(line, lMargin, bY);
    bY += 4.5;
  });

  if (company.upiNumber) {
    bY += 2;
    pdf.text(`UPI Mobile Number: ${company.upiNumber}`, lMargin, bY);
  }

  // Right-aligned Financial Totals
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text('Subtotal Value:', 110, finalY);
  pdf.text(parseFloat(doc.subTotal).toFixed(2), 195, finalY, { align: 'right' });
  finalY += 4.5;

  pdf.text(`Tax Amount (${doc.taxInclusive ? 'GST Inclusive' : 'GST Exclusive'}):`, 110, finalY);
  pdf.text(parseFloat(doc.taxAmount).toFixed(2), 195, finalY, { align: 'right' });
  finalY += 4.5;

  pdf.text('Rounding adjustment:', 110, finalY);
  pdf.text(parseFloat(doc.rounding).toFixed(2), 195, finalY, { align: 'right' });
  finalY += 4.8;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  pdf.text('Grand Total:', 110, finalY);
  pdf.text(parseFloat(doc.grandTotal).toFixed(2), 195, finalY, { align: 'right' });
  
  finalY += 8;
  pdf.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  pdf.setFontSize(8.5);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Amount in Words:', lMargin, bY + 5);
  pdf.setFont('helvetica', 'italic');
  pdf.text(doc.amountInWords || 'Zero Rupees Only', lMargin, bY + 10, { maxWidth: 180 });

  finalY = Math.max(bY + 16, finalY + 8);

  // Check signature bounds
  if (finalY > pageHeight - 40) {
    pdf.addPage();
    drawPageHeader(3, 3);
    finalY = 20;
  }

  // 5. AUTHORIZED SIGNATURE
  const sigX = 145;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.text('Authorized Signatory', sigX, finalY + 20);
  pdf.text('For ' + (company.companyName || 'Business Owner'), sigX, finalY);
  
  if (company.signature) {
    try {
      pdf.addImage(company.signature, 'PNG', sigX - 5, finalY + 2, 40, 14);
    } catch {
      console.warn("Failed to inject hand signature to PDF");
    }
  }

  // Footer label (Page numbers and watermark)
  const totalPageCount = (pdf as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPageCount; i++) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(grayTextColor[0], grayTextColor[1], grayTextColor[2]);
    pdf.text(`Page ${i} of ${totalPageCount}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
    pdf.text('Powered by AI Invoice System', 15, pageHeight - 8);
  }

  // Action flow trigger
  if (action === 'print') {
    // Generate blob and open in new tab for standard browser print triggers
    const blobUrl = pdf.output('bloburl');
    window.open(blobUrl, '_blank');
  } else {
    // Standard download
    pdf.save(`${doc.docType.toLowerCase()}_${doc.number}_${Date.now()}.pdf`);
  }
}
