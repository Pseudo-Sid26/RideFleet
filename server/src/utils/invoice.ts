import PDFDocument from 'pdfkit';
import { Response } from 'express';

interface InvoiceData {
  invoiceNumber: string;
  invoiceDate: Date;
  booking: {
    _id: string;
    tripType: string;
    pickupLocation: {
      address: string;
      city: string;
      state?: string;
    };
    dropLocation: {
      address: string;
      city: string;
      state?: string;
    };
    pickupDateTime: Date;
    returnDateTime?: Date;
    status: string;
    pricing: {
      basePrice: number;
      driverCharge: number;
      gstAmount: number;
      platformFee: number;
      discount: number;
      totalAmount: number;
      advanceAmount: number;
      remainingAmount: number;
    };
  };
  car: {
    brand: string;
    model: string;
    registrationNumber: string;
    category: {
      vehicleType: string;
      seatingCapacity: number;
    };
  };
  passenger: {
    name: string;
    email: string;
    phone: string;
    gstin?: string;
  };
  owner: {
    name: string;
    phone: string;
    businessName?: string;
    gstin?: string;
    pan?: string;
  };
  payment?: {
    paymentId: string;
    method: string;
    paidAt: Date;
  };
  // Company GST details
  companyDetails?: {
    name: string;
    gstin: string;
    pan: string;
    address: string;
    sacCode: string; // Service Accounting Code for transport services
  };
}

// Format currency
const formatCurrency = (amount: number): string => {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Format date
const formatDate = (date: Date): string => {
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// Format datetime
const formatDateTime = (date: Date): string => {
  return new Date(date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const generateInvoicePDF = (data: InvoiceData, res: Response): void => {
  const doc = new PDFDocument({ 
    size: 'A4', 
    margin: 50,
    info: {
      Title: `Invoice - ${data.invoiceNumber}`,
      Author: 'RideFleet',
    }
  });

  // Set response headers for PDF download
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=invoice-${data.invoiceNumber}.pdf`);

  // Pipe the PDF to response
  doc.pipe(res);

  // Colors
  const primaryColor = '#667eea';
  const darkColor = '#333333';
  const grayColor = '#666666';
  const lightGray = '#f5f5f5';

  // ============ HEADER ============
  // Company Logo/Name
  doc
    .fillColor(primaryColor)
    .fontSize(28)
    .font('Helvetica-Bold')
    .text('RideFleet', 50, 50);

  doc
    .fillColor(grayColor)
    .fontSize(10)
    .font('Helvetica')
    .text('Your Journey, Your Way', 50, 82);

  // Invoice Title
  doc
    .fillColor(darkColor)
    .fontSize(24)
    .font('Helvetica-Bold')
    .text('INVOICE', 400, 50, { align: 'right' });

  // Invoice Details
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor(grayColor)
    .text(`Invoice #: ${data.invoiceNumber}`, 400, 80, { align: 'right' })
    .text(`Date: ${formatDate(data.invoiceDate)}`, 400, 95, { align: 'right' })
    .text(`Booking ID: ${data.booking._id.toString().slice(-8).toUpperCase()}`, 400, 110, { align: 'right' });

  // Horizontal line
  doc
    .strokeColor(primaryColor)
    .lineWidth(2)
    .moveTo(50, 140)
    .lineTo(545, 140)
    .stroke();

  // ============ BILLING INFO ============
  let yPos = 160;

  // Bill To
  doc
    .fillColor(primaryColor)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('BILL TO:', 50, yPos);

  doc
    .fillColor(darkColor)
    .fontSize(11)
    .font('Helvetica-Bold')
    .text(data.passenger.name, 50, yPos + 18);

  doc
    .fillColor(grayColor)
    .fontSize(10)
    .font('Helvetica')
    .text(data.passenger.email, 50, yPos + 33)
    .text(data.passenger.phone, 50, yPos + 48);

  // Service Provider
  doc
    .fillColor(primaryColor)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('SERVICE PROVIDER:', 350, yPos);

  doc
    .fillColor(darkColor)
    .fontSize(11)
    .font('Helvetica-Bold')
    .text(data.owner.name, 350, yPos + 18);

  doc
    .fillColor(grayColor)
    .fontSize(10)
    .font('Helvetica')
    .text(`Phone: ${data.owner.phone}`, 350, yPos + 33);

  // ============ TRIP DETAILS ============
  yPos = 250;

  // Trip Details Header
  doc
    .fillColor(primaryColor)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('TRIP DETAILS', 50, yPos);

  yPos += 20;

  // Trip Details Box
  doc
    .fillColor(lightGray)
    .rect(50, yPos, 495, 100)
    .fill();

  doc
    .fillColor(darkColor)
    .fontSize(10)
    .font('Helvetica');

  const tripY = yPos + 15;
  
  // Left column
  doc
    .font('Helvetica-Bold')
    .text('Vehicle:', 60, tripY)
    .font('Helvetica')
    .text(`${data.car.brand} ${data.car.model}`, 130, tripY);

  doc
    .font('Helvetica-Bold')
    .text('Reg. No:', 60, tripY + 18)
    .font('Helvetica')
    .text(data.car.registrationNumber, 130, tripY + 18);

  doc
    .font('Helvetica-Bold')
    .text('Type:', 60, tripY + 36)
    .font('Helvetica')
    .text(`${data.car.category.vehicleType} (${data.car.category.seatingCapacity} seats)`, 130, tripY + 36);

  doc
    .font('Helvetica-Bold')
    .text('Trip Type:', 60, tripY + 54)
    .font('Helvetica')
    .text(data.booking.tripType.replace('-', ' ').toUpperCase(), 130, tripY + 54);

  // Right column
  doc
    .font('Helvetica-Bold')
    .text('Pickup:', 300, tripY)
    .font('Helvetica')
    .text(data.booking.pickupLocation.city, 360, tripY);

  doc
    .font('Helvetica-Bold')
    .text('Drop:', 300, tripY + 18)
    .font('Helvetica')
    .text(data.booking.dropLocation.city, 360, tripY + 18);

  doc
    .font('Helvetica-Bold')
    .text('Date:', 300, tripY + 36)
    .font('Helvetica')
    .text(formatDateTime(data.booking.pickupDateTime), 360, tripY + 36);

  if (data.booking.returnDateTime) {
    doc
      .font('Helvetica-Bold')
      .text('Return:', 300, tripY + 54)
      .font('Helvetica')
      .text(formatDateTime(data.booking.returnDateTime), 360, tripY + 54);
  }

  // ============ PRICING TABLE ============
  yPos = 380;

  // Table Header
  doc
    .fillColor(primaryColor)
    .rect(50, yPos, 495, 25)
    .fill();

  doc
    .fillColor('#ffffff')
    .fontSize(11)
    .font('Helvetica-Bold')
    .text('Description', 60, yPos + 7)
    .text('HSN/SAC', 280, yPos + 7)
    .text('Amount', 450, yPos + 7, { align: 'right', width: 85 });

  yPos += 25;

  // Table Rows
  const pricing = data.booking.pricing;
  const sacCode = data.companyDetails?.sacCode || '996411'; // SAC for rental services of transport
  const cgstAmount = pricing.gstAmount / 2;
  const sgstAmount = pricing.gstAmount / 2;
  
  const rows = [
    { description: 'Base Fare', hsn: sacCode, amount: pricing.basePrice },
    { description: 'Driver Charges', hsn: sacCode, amount: pricing.driverCharge },
    { description: 'CGST @ 2.5%', hsn: '', amount: cgstAmount },
    { description: 'SGST @ 2.5%', hsn: '', amount: sgstAmount },
    { description: 'Platform Fee', hsn: '998599', amount: pricing.platformFee },
  ];

  if (pricing.discount > 0) {
    rows.push({ description: 'Discount', hsn: '', amount: -pricing.discount });
  }

  rows.forEach((row, index) => {
    const bgColor = index % 2 === 0 ? '#ffffff' : lightGray;
    doc
      .fillColor(bgColor)
      .rect(50, yPos, 495, 22)
      .fill();

    doc
      .fillColor(darkColor)
      .fontSize(10)
      .font('Helvetica')
      .text(row.description, 60, yPos + 6)
      .text(row.hsn || '', 280, yPos + 6)
      .fillColor(row.amount < 0 ? '#e74c3c' : darkColor)
      .text(formatCurrency(Math.abs(row.amount)), 450, yPos + 6, { align: 'right', width: 85 });

    yPos += 22;
  });

  // Total Row
  doc
    .fillColor(primaryColor)
    .rect(50, yPos, 495, 28)
    .fill();

  doc
    .fillColor('#ffffff')
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('TOTAL AMOUNT', 60, yPos + 8)
    .text(formatCurrency(pricing.totalAmount), 450, yPos + 8, { align: 'right', width: 85 });

  yPos += 40;

  // ============ GST SUMMARY ============
  if (data.owner.gstin || data.companyDetails?.gstin) {
    doc
      .fillColor(primaryColor)
      .fontSize(11)
      .font('Helvetica-Bold')
      .text('TAX SUMMARY', 50, yPos);

    yPos += 18;

    doc
      .fillColor(lightGray)
      .rect(50, yPos, 250, 60)
      .fill();

    doc
      .fillColor(darkColor)
      .fontSize(9)
      .font('Helvetica');

    doc
      .font('Helvetica-Bold')
      .text('Taxable Value:', 60, yPos + 8)
      .font('Helvetica')
      .text(formatCurrency(pricing.basePrice + pricing.driverCharge), 140, yPos + 8);

    doc
      .font('Helvetica-Bold')
      .text('CGST @ 2.5%:', 60, yPos + 22)
      .font('Helvetica')
      .text(formatCurrency(cgstAmount), 140, yPos + 22);

    doc
      .font('Helvetica-Bold')
      .text('SGST @ 2.5%:', 60, yPos + 36)
      .font('Helvetica')
      .text(formatCurrency(sgstAmount), 140, yPos + 36);

    // Provider GST Info
    if (data.owner.gstin || data.companyDetails?.gstin) {
      doc
        .fillColor(lightGray)
        .rect(320, yPos, 225, 60)
        .fill();

      doc
        .fillColor(darkColor)
        .font('Helvetica-Bold')
        .text('Service Provider GSTIN:', 330, yPos + 8)
        .font('Helvetica')
        .text(data.owner.gstin || data.companyDetails?.gstin || 'N/A', 330, yPos + 22);

      if (data.owner.pan) {
        doc
          .font('Helvetica-Bold')
          .text('PAN:', 330, yPos + 36)
          .font('Helvetica')
          .text(data.owner.pan, 360, yPos + 36);
      }
    }

    yPos += 70;
  }

  // ============ PAYMENT STATUS ============
  doc
    .fillColor(primaryColor)
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('PAYMENT SUMMARY', 50, yPos);

  yPos += 20;

  // Payment details box
  doc
    .fillColor(lightGray)
    .rect(50, yPos, 250, 70)
    .fill();

  doc
    .fillColor(darkColor)
    .fontSize(10)
    .font('Helvetica');

  doc
    .font('Helvetica-Bold')
    .text('Advance Paid:', 60, yPos + 10)
    .font('Helvetica')
    .fillColor('#27ae60')
    .text(formatCurrency(pricing.advanceAmount), 160, yPos + 10);

  doc
    .fillColor(darkColor)
    .font('Helvetica-Bold')
    .text('Remaining:', 60, yPos + 28)
    .font('Helvetica')
    .fillColor(pricing.remainingAmount > 0 ? '#e74c3c' : '#27ae60')
    .text(formatCurrency(pricing.remainingAmount), 160, yPos + 28);

  doc
    .fillColor(darkColor)
    .font('Helvetica-Bold')
    .text('Status:', 60, yPos + 46)
    .font('Helvetica')
    .fillColor(data.booking.status === 'completed' ? '#27ae60' : primaryColor)
    .text(data.booking.status.toUpperCase(), 160, yPos + 46);

  // Payment ID if available
  if (data.payment?.paymentId) {
    doc
      .fillColor(lightGray)
      .rect(320, yPos, 225, 70)
      .fill();

    doc
      .fillColor(darkColor)
      .fontSize(10)
      .font('Helvetica-Bold')
      .text('Payment ID:', 330, yPos + 10)
      .font('Helvetica')
      .text(data.payment.paymentId, 330, yPos + 25);

    if (data.payment.paidAt) {
      doc
        .font('Helvetica-Bold')
        .text('Paid On:', 330, yPos + 43)
        .font('Helvetica')
        .text(formatDateTime(data.payment.paidAt), 330, yPos + 56);
    }
  }

  // ============ FOOTER ============
  const footerY = 720;

  // Thank you message
  doc
    .fillColor(primaryColor)
    .fontSize(14)
    .font('Helvetica-Bold')
    .text('Thank you for choosing RideFleet!', 50, footerY, { align: 'center', width: 495 });

  doc
    .fillColor(grayColor)
    .fontSize(9)
    .font('Helvetica')
    .text('For any queries, contact us at support@ridefleet.com', 50, footerY + 20, { align: 'center', width: 495 })
    .text('This is a computer-generated invoice and does not require a signature.', 50, footerY + 35, { align: 'center', width: 495 });

  // Bottom border
  doc
    .strokeColor(primaryColor)
    .lineWidth(3)
    .moveTo(50, 780)
    .lineTo(545, 780)
    .stroke();

  // Finalize the PDF
  doc.end();
};

export default generateInvoicePDF;
