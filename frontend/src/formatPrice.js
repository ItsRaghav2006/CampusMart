const inr = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", minimumFractionDigits:0, maximumFractionDigits:2});
export const formatPrice = value => inr.format(value);
