function finite(x: number, name: string): void { if (!Number.isFinite(x)) throw new RangeError(name+" must be finite"); }
function positive(x: number, name: string): void { finite(x,name); if (x<=0) throw new RangeError(name+" must be positive"); }
export function linearMarket(demandIntercept: number, demandSlope: number, supplyIntercept: number, supplySlope: number, tax = 0) {
  positive(demandIntercept,"demand intercept");positive(demandSlope,"demand slope");finite(supplyIntercept,"supply intercept");positive(supplySlope,"supply slope");finite(tax,"tax");
  if(supplyIntercept<0) throw new RangeError("Supply intercept must be nonnegative for this model");
  const quantity=(demandIntercept-supplyIntercept-tax)/(demandSlope+supplySlope);
  if(!Number.isFinite(quantity)||quantity<=0) throw new RangeError("No positive interior equilibrium in this model");
  const buyerPrice=demandIntercept-demandSlope*quantity;
  const sellerPrice=supplyIntercept+supplySlope*quantity;
  if(buyerPrice<=0||sellerPrice<=0) throw new RangeError("Nonpositive prices outside supported interior model");
  const consumerSurplus=.5*(demandIntercept-buyerPrice)*quantity;
  const producerSurplus=.5*(sellerPrice-supplyIntercept)*quantity;
  const governmentRevenue=tax*quantity;
  const totalSurplus=consumerSurplus+producerSurplus+governmentRevenue;
  const demandElasticity=-buyerPrice/(demandSlope*quantity);
  const supplyElasticity=sellerPrice/(supplySlope*quantity);
  [buyerPrice,sellerPrice,consumerSurplus,producerSurplus,governmentRevenue,totalSurplus,demandElasticity,supplyElasticity].forEach(v=>finite(v,"market result"));
  return {quantity,buyerPrice,sellerPrice,tax,consumerSurplus,producerSurplus,governmentRevenue,totalSurplus,demandElasticity,supplyElasticity};
}
