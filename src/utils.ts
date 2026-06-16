// English number to words conversion algorithm for professional invoicing
export function amountToWords(amount: number | string): string {
  const num = Math.abs(parseFloat(String(amount)) || 0);
  const integerPart = Math.floor(num);
  const decimalPart = Math.round((num - integerPart) * 100);

  const units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const scales = ["", "Thousand", "Lakh", "Crore"]; // Indian numbering format is standard for GST/sanitary businesses

  function convertInteger(n: number): string {
    if (n === 0) return "Zero";
    
    let words = "";
    
    // Split into cores, lakhs, thousands, and hundreds
    const crore = Math.floor(n / 10000000);
    n %= 10000000;
    
    const lakh = Math.floor(n / 100000);
    n %= 100000;
    
    const thousand = Math.floor(n / 1000);
    n %= 1000;
    
    const hundred = Math.floor(n / 100);
    n %= 100;

    if (crore > 0) {
      words += convertBelowThousand(crore) + " Crore ";
    }
    if (lakh > 0) {
      words += convertBelowThousand(lakh) + " Lakh ";
    }
    if (thousand > 0) {
      words += convertBelowThousand(thousand) + " Thousand ";
    }
    if (hundred > 0) {
      words += convertBelowThousand(hundred) + " Hundred ";
    }
    if (n > 0) {
      if (words !== "") words += "and ";
      words += convertBelowThousand(n);
    }
    
    return words.trim();
  }

  function convertBelowThousand(val: number): string {
    if (val < 20) return units[val];
    const tenVal = Math.floor(val / 10);
    const unitVal = val % 10;
    return (tens[tenVal] + (unitVal > 0 ? " " + units[unitVal] : "")).trim();
  }

  const integerWords = integerPart > 0 ? convertInteger(integerPart) + " Rupees" : "Zero Rupees";
  const decimalWords = decimalPart > 0 ? ` and ${convertBelowThousand(decimalPart)} Paise` : "";

  return `${integerWords}${decimalWords} Only`;
}

// Simple GST or sales tax calculator helper
export function calculateTotals(items: Array<{ quantity: string; rate: string; discountPercent: string; amount: string; isAmountOverridden?: boolean }>, taxInclusive: boolean = true) {
  let subTotal = 0;
  
  items.forEach(item => {
    let itemAmt = 0;
    if (item.isAmountOverridden) {
      itemAmt = parseFloat(item.amount) || 0;
    } else {
      const qty = parseFloat(item.quantity) || 0;
      const rate = parseFloat(item.rate) || 0;
      const disc = parseFloat(item.discountPercent) || 0;
      itemAmt = qty * rate * (1 - disc / 100);
    }
    subTotal += itemAmt;
  });

  let taxAmount = 0;
  let grandTotal = 0;

  // For hardware/sanitary standard GST is 18% inclusive or exclusive
  const taxRate = 0.18; 

  if (taxInclusive) {
    // subTotal is the checkout value. We derive tax amount inside it.
    taxAmount = subTotal * (taxRate / (1 + taxRate));
    grandTotal = subTotal;
  } else {
    taxAmount = subTotal * taxRate;
    grandTotal = subTotal + taxAmount;
  }

  const roundedGrandTotal = Math.round(grandTotal);
  const rounding = roundedGrandTotal - grandTotal;

  return {
    subTotal: subTotal.toFixed(2),
    taxAmount: taxAmount.toFixed(2),
    rounding: rounding.toFixed(2),
    grandTotal: roundedGrandTotal.toString(),
    amountInWords: amountToWords(roundedGrandTotal)
  };
}
