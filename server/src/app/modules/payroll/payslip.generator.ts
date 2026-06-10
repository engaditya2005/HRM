import PDFDocument from "pdfkit";
import { Response } from "express";

/* ======================================= */
/*    INDIAN CURRENCY NUMBER TO WORDS      */
/* ======================================= */
const numberToWords = (num: number): string => {
  if (num === 0) return 'Zero';
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const numString = num.toString();
  if (numString.length > 9) return 'Overflow';

  const n = ('000000000' + numString).slice(-9);
  const crore = parseInt(n.slice(0, 2));
  const lakh = parseInt(n.slice(2, 4));
  const thousand = parseInt(n.slice(4, 6));
  const hundred = parseInt(n.charAt(6));
  const tens = parseInt(n.slice(7, 9));

  let str = '';
  if (crore) {
    str += (crore < 20 ? a[crore] : b[Math.floor(crore / 10)] + ' ' + a[crore % 10]) + ' Crore ';
  }
  if (lakh) {
    str += (lakh < 20 ? a[lakh] : b[Math.floor(lakh / 10)] + ' ' + a[lakh % 10]) + ' Lakh ';
  }
  if (thousand) {
    str += (thousand < 20 ? a[thousand] : b[Math.floor(thousand / 10)] + ' ' + a[thousand % 10]) + ' Thousand ';
  }
  if (hundred) {
    str += a[hundred] + ' Hundred ';
  }
  if (tens) {
    if (str !== '') str += 'and ';
    str += (tens < 20 ? a[tens] : b[Math.floor(tens / 10)] + ' ' + a[tens % 10]) + ' ';
  }
  return str.trim() + ' Rupees Only';
};

/* ======================================= */
/*        PAYSLIP PDF GENERATOR            */
/* ======================================= */
export function generatePayslipPDF(payroll: any, res: Response) {
    const emp = payroll.employee || {};
    const company = payroll.company || {};
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthLabel = `${monthNames[(payroll.month || 1) - 1]} ${payroll.year}`;
    const empName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
    const filename = `Payslip_${empName.replace(/\s+/g, "_")}_${monthLabel}.pdf`;

    // Set response headers
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    doc.pipe(res);

    const W = doc.page.width - 80; // Usable width (approx 515)

    /* ---------- HEADER (Logo + Company Details) ---------- */
    // Logo Box on the left
    doc.rect(40, 40, 60, 60).strokeColor("#cbd5e0").lineWidth(1).stroke();
    doc.rect(41, 41, 58, 58).fillColor("#f7fafc").fill();
    doc.fillColor("#a0aec0").fontSize(10).font("Helvetica-Bold")
        .text("Logo", 40, 65, { width: 60, align: "center" });

    // Company details next to logo
    const startX = 115;
    doc.fillColor("#1a202c").fontSize(14).font("Helvetica-Bold")
        .text(company.name || "Company Name", startX, 40);
    doc.fillColor("#4a5568").fontSize(9).font("Helvetica")
        .text(company.address || "Company Address", startX, 58, { width: W - 75 });
    doc.fillColor("#1a202c").fontSize(10).font("Helvetica-Bold")
        .text(`Payslip for the Month of ${monthLabel}`, startX, 85);

    // Divider line
    doc.moveTo(40, 115).lineTo(40 + W, 115).strokeColor("#cbd5e0").lineWidth(1).stroke();

    /* ---------- EMPLOYEE INFO & NET PAY ROW ---------- */
    const col1 = 40, col2 = 135;
    const col3 = 300;

    const info = [
        ["Employee Name", `: ${empName}`],
        ["Employee ID", `: ${emp.employeeId || "-"}`],
        ["Pay Period", `: ${monthLabel}`],
        ["Pay Date", `: ${payroll.paymentDate ? new Date(payroll.paymentDate).toLocaleDateString("en-IN") : (payroll.createdAt ? new Date(payroll.createdAt).toLocaleDateString("en-IN") : "-")}`],
    ];

    let infoY = 125;
    info.forEach(([label, value]) => {
        doc.fillColor("#718096").fontSize(9).font("Helvetica").text(label, col1, infoY);
        doc.fillColor("#1a202c").fontSize(9).font("Helvetica-Bold").text(value, col2, infoY);
        infoY += 16;
    });

    // Net pay amount on the right
    const formattedNetPay = `Rs. ${Number(payroll.netSalary || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    doc.fillColor("#16a34a").fontSize(18).font("Helvetica-Bold")
        .text(formattedNetPay, col3, 135, { width: W - (col3 - 40), align: "right" });
    doc.fillColor("#a0aec0").fontSize(9).font("Helvetica-Bold")
        .text("Total Net Pay", col3, 158, { width: W - (col3 - 40), align: "right" });

    // Divider line
    doc.moveTo(40, 200).lineTo(40 + W, 200).strokeColor("#cbd5e0").lineWidth(1).stroke();

    /* ---------- INCOME DETAILS HEADER ---------- */
    let y = 212;
    doc.fillColor("#1a202c").fontSize(11).font("Helvetica-Bold").text("Income Details", 40, y);
    y += 18;

    /* ---------- EARNINGS & DEDUCTIONS TABLES ---------- */
    // Dynamically list non-zero items based on the employee's payroll structure
    const earnings = [
        ["Basic Salary", payroll.basicSalary],
        ["House Rent Allowance", payroll.hra],
        ["Dearness Allowance", payroll.da],
        ["Travel Allowance", payroll.conveyanceAllowance],
        ["Medical Allowance", payroll.medicalAllowance],
        ["Special Allowance", payroll.specialAllowance],
        ["Other Allowance", payroll.otherAllowances],
        ["Overtime", payroll.overtime],
        ["Bonus", payroll.bonus],
        ["Incentive", payroll.incentive],
    ].filter(([, v]) => v && Number(v) > 0);

    const deductions = [
        ["Employee Provident Fund", payroll.pf],
        ["Employee ESI", payroll.esi],
        ["Professional Tax", payroll.professionalTax],
        ["Tax Deducted at Source (TDS)", payroll.tds],
        ["Loan Deduction", payroll.loanDeduction],
        ["Advance Deduction", payroll.advanceDeduction],
        ["LOP Deduction", payroll.otherDeductions],
    ].filter(([, v]) => v && Number(v) > 0);

    const halfW = (W - 15) / 2; // 250 width
    const leftTableX = 40;
    const rightTableX = 40 + halfW + 15; // 305

    // Draw headers backgrounds
    doc.rect(leftTableX, y, halfW, 20).fill("#f1f5f9");
    doc.rect(rightTableX, y, halfW, 20).fill("#f1f5f9");

    // Stroke headers borders
    doc.rect(leftTableX, y, halfW, 20).strokeColor("#cbd5e0").lineWidth(1).stroke();
    doc.rect(rightTableX, y, halfW, 20).strokeColor("#cbd5e0").lineWidth(1).stroke();

    // Table Header Texts
    doc.fillColor("#1a202c").fontSize(8).font("Helvetica-Bold")
        .text("Earnings", leftTableX + 8, y + 6)
        .text("Amount", leftTableX + halfW - 60, y + 6, { width: 52, align: "right" });

    doc.text("Deductions", rightTableX + 8, y + 6)
        .text("Amount", rightTableX + halfW - 60, y + 6, { width: 52, align: "right" });

    y += 20;

    // Draw Rows
    const maxRows = Math.max(earnings.length, deductions.length);
    const rowH = 18;

    for (let i = 0; i < maxRows; i++) {
        // Draw row bottom and side borders
        doc.moveTo(leftTableX, y + rowH).lineTo(leftTableX + halfW, y + rowH).strokeColor("#cbd5e0").stroke();
        doc.moveTo(rightTableX, y + rowH).lineTo(rightTableX + halfW, y + rowH).strokeColor("#cbd5e0").stroke();

        doc.moveTo(leftTableX, y).lineTo(leftTableX, y + rowH).strokeColor("#cbd5e0").stroke();
        doc.moveTo(leftTableX + halfW, y).lineTo(leftTableX + halfW, y + rowH).strokeColor("#cbd5e0").stroke();
        doc.moveTo(rightTableX, y).lineTo(rightTableX, y + rowH).strokeColor("#cbd5e0").stroke();
        doc.moveTo(rightTableX + halfW, y).lineTo(rightTableX + halfW, y + rowH).strokeColor("#cbd5e0").stroke();

        if (earnings[i]) {
            const valStr = `Rs. ${Number(earnings[i][1]).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            doc.fillColor("#4a5568").fontSize(8).font("Helvetica").text(String(earnings[i][0]), leftTableX + 8, y + 5);
            doc.fillColor("#1a202c").fontSize(8).font("Helvetica-Bold").text(valStr, leftTableX + halfW - 90, y + 5, { width: 82, align: "right" });
        }
        if (deductions[i]) {
            const valStr = `Rs. ${Number(deductions[i][1]).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            doc.fillColor("#4a5568").fontSize(8).font("Helvetica").text(String(deductions[i][0]), rightTableX + 8, y + 5);
            doc.fillColor("#1a202c").fontSize(8).font("Helvetica-Bold").text(valStr, rightTableX + halfW - 90, y + 5, { width: 82, align: "right" });
        }
        y += rowH;
    }

    // Draw totals rows background
    doc.rect(leftTableX, y, halfW, 20).fill("#f8fafc");
    doc.rect(rightTableX, y, halfW, 20).fill("#f8fafc");

    // Totals borders
    doc.rect(leftTableX, y, halfW, 20).strokeColor("#cbd5e0").stroke();
    doc.rect(rightTableX, y, halfW, 20).strokeColor("#cbd5e0").stroke();

    // Totals values
    const grossValStr = `Rs. ${Number(payroll.grossEarnings || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const dedValStr = `Rs. ${Number(payroll.totalDeductions || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    doc.fillColor("#1a202c").fontSize(8).font("Helvetica-Bold")
        .text("Gross Earnings", leftTableX + 8, y + 6)
        .text(grossValStr, leftTableX + halfW - 90, y + 6, { width: 82, align: "right" });

    doc.text("Total Deductions", rightTableX + 8, y + 6)
        .text(dedValStr, rightTableX + halfW - 90, y + 6, { width: 82, align: "right" });

    y += 20;

    if (payroll.expenseReimbursement && Number(payroll.expenseReimbursement) > 0) {
        doc.rect(leftTableX, y, halfW, 20).fill("#f8fafc");
        doc.rect(leftTableX, y, halfW, 20).strokeColor("#cbd5e0").stroke();
        const reimbValStr = `Rs. ${Number(payroll.expenseReimbursement).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        doc.fillColor("#1a202c").fontSize(8).font("Helvetica-Bold")
            .text("Reimbursements", leftTableX + 8, y + 6)
            .text(reimbValStr, leftTableX + halfW - 90, y + 6, { width: 82, align: "right" });
        y += 20;
    }

    y += 10;

    /* ---------- TOTAL NET PAYABLE CENTER BOX ---------- */
    doc.roundedRect(40, y, W, 65, 4).fillColor("#f0fdf4").fill();
    doc.roundedRect(40, y, W, 65, 4).strokeColor("#d1fae5").lineWidth(1).stroke();

    doc.fillColor("#4a5568").fontSize(8).font("Helvetica-Bold")
        .text("Total Net Payable", 40, y + 8, { width: W, align: "center" });
    const formulaStr = payroll.expenseReimbursement && Number(payroll.expenseReimbursement) > 0
        ? "(Gross Earnings - Total Deductions + Reimbursements)"
        : "(Gross Earnings - Total Deductions)";
    doc.fillColor("#718096").fontSize(8).font("Helvetica")
        .text(formulaStr, 40, y + 18, { width: W, align: "center" });

    const netPayRounded = Math.round(payroll.netSalary || 0);
    const netPayStr = `Rs. ${netPayRounded.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    doc.fillColor("#16a34a").fontSize(18).font("Helvetica-Bold")
        .text(netPayStr, 40, y + 28, { width: W, align: "center" });

    const words = `Amount In Words: ${numberToWords(netPayRounded)}`;
    doc.fillColor("#4a5568").fontSize(8).font("Helvetica-Bold")
        .text(words, 40, y + 48, { width: W, align: "center" });

    y += 90;

    /* ---------- FOOTER ---------- */
    doc.fillColor("#a0aec0").fontSize(8).font("Helvetica-Bold")
        .text("-- This is a system-generated document. --", 40, y, { width: W, align: "center" });

    doc.end();
}
